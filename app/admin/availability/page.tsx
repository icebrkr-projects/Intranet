"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import {
  AVAILABILITY_DAY_LABELS,
  buildWeeklyAvailabilityHeatmap,
  getBandAvailabilityBreakdown,
  getCurrentAvailabilitySummary,
  getTodayStatusRows,
  getUpcomingAbsences,
  type AvailabilityRow,
  type StudentRow,
} from "@/lib/availability";
import {
  getStudentDepartment,
  getStudentName,
  getStudentProgram,
  getStudentRegistrationNumber,
  getStudentSemester,
  getStudentYearLabel,
} from "@/lib/student-data";
import { supabase } from "@/lib/supabase";

type ViewMode = "grid" | "absences";

type StudentProfileRow = {
  registration_number: string;
  avatar_url: string | null;
};

type SelectedWindow = {
  dayOrder: number;
  dayLabel: string;
  timeLabel: string;
};

function formatDateLabel(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getOverallAttendance(data: StudentRow["data"]) {
  const attendance = data?.attendance;
  if (
    attendance &&
    typeof attendance === "object" &&
    "attendance" in attendance &&
    attendance.attendance &&
    typeof attendance.attendance === "object" &&
    "overall_attendance" in attendance.attendance
  ) {
    const value = attendance.attendance.overall_attendance;
    return typeof value === "number" ? value : Number(value ?? 0);
  }

  return 0;
}

function getStatSummary(
  students: StudentRow[],
  availabilityRows: AvailabilityRow[],
  todayStatus: ReturnType<typeof getTodayStatusRows>,
  heatmap: ReturnType<typeof buildWeeklyAvailabilityHeatmap>,
) {
  const freeNow = todayStatus.filter((row) => row.tone === "available").length;
  const unavailableRows = availabilityRows.filter(
    (row) => row.data.status === "not_available",
  ).length;

  const attendanceAverage =
    students.length > 0
      ? Math.round(
          students.reduce(
            (total, student) => total + getOverallAttendance(student.data),
            0,
          ) / students.length,
        )
      : 0;

  const mostOpenDay = heatmap.days
    .map((day, columnIndex) => {
      let score = 0;
      heatmap.cells.forEach((row) => {
        score +=
          row[columnIndex] === "free" ? 2 : row[columnIndex] === "mixed" ? 1 : 0;
      });
      return { day, score };
    })
    .sort((left, right) => right.score - left.score)[0];

  return {
    trackedStudents: students.length,
    freeNow,
    unavailableRows,
    attendanceAverage,
    bestDay: mostOpenDay?.day ?? "N/A",
  };
}

function getStudentBreakdown(
  student: StudentRow,
  availabilityRows: AvailabilityRow[],
) {
  const reg = getStudentRegistrationNumber(student.data);
  const availability = availabilityRows.find((row) => row.netid === reg)?.data;
  const summary = getCurrentAvailabilitySummary(
    student,
    new Map(availabilityRows.map((row) => [row.netid, row.data])),
  );

  return {
    name: getStudentName(student.data),
    registrationNumber: reg,
    department: getStudentDepartment(student.data),
    program: getStudentProgram(student.data),
    semester: getStudentSemester(student.data),
    year: getStudentYearLabel(student.data),
    status: summary.label,
    tone: summary.status,
    reason: summary.reason,
    availability,
  };
}

function getInsightSummary(
  students: StudentRow[],
  availabilityRows: AvailabilityRow[],
  heatmap: ReturnType<typeof buildWeeklyAvailabilityHeatmap>,
) {
  const availableRows = getTodayStatusRows(students, availabilityRows);
  const availableCount = availableRows.filter(
    (row) => row.tone === "available",
  ).length;

  const dayScores = heatmap.days.map((day, columnIndex) => {
    let score = 0;

    heatmap.cells.forEach((row) => {
      const cell = row[columnIndex];
      score += cell === "free" ? 2 : cell === "mixed" ? 1 : 0;
    });

    return { day, score };
  });

  const bestDay = [...dayScores].sort((left, right) => right.score - left.score)[0];
  const busyAbsenceCount = availabilityRows.filter(
    (row) => row.data.status === "not_available",
  ).length;

  return {
    strategy: bestDay
      ? `Optimal time for cohort-wide announcements is ${bestDay.day}.`
      : "Need more schedule data for strategy insights.",
    constraint:
      busyAbsenceCount > 0
        ? `${busyAbsenceCount} students have active or upcoming unavailability records.`
        : "No active absence constraints recorded right now.",
    availableNow: availableCount,
  };
}

export default function AdminAvailabilityPage() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [availabilityRows, setAvailabilityRows] = useState<AvailabilityRow[]>(
    [],
  );
  const [avatarMap, setAvatarMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [departmentFilter, setDepartmentFilter] = useState("All Cohorts");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedWindow, setSelectedWindow] = useState<SelectedWindow | null>(
    null,
  );
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      const [studentsResult, availabilityResult, profileResult] = await Promise.all([
        supabase.from("students").select("id, netid, data"),
        supabase.from("availability").select("id, netid, data"),
        supabase.from("student_profiles").select("registration_number, avatar_url"),
      ]);

      if (cancelled) {
        return;
      }

      if (studentsResult.error) {
        setError("Unable to load student records for availability insights.");
        setLoading(false);
        return;
      }

      setStudents((studentsResult.data as StudentRow[]) ?? []);
      setAvailabilityRows((availabilityResult.data as AvailabilityRow[]) ?? []);
      setAvatarMap(
        Object.fromEntries(
          ((profileResult.data as StudentProfileRow[] | null) ?? [])
            .filter((row) => row.registration_number && row.avatar_url)
            .map((row) => [row.registration_number, row.avatar_url as string]),
        ),
      );
      setLoading(false);
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, []);

  const departmentOptions = useMemo(() => {
    const departments = new Set(
      students
        .map((student) => getStudentDepartment(student.data))
        .filter(Boolean),
    );

    return ["All Cohorts", ...Array.from(departments)];
  }, [students]);

  const filteredStudents = useMemo(() => {
    const lowered = searchQuery.trim().toLowerCase();

    return students.filter((student) => {
      const departmentMatches =
        departmentFilter === "All Cohorts" ||
        getStudentDepartment(student.data) === departmentFilter;

      if (!departmentMatches) {
        return false;
      }

      if (!lowered) {
        return true;
      }

      const name = getStudentName(student.data).toLowerCase();
      const reg = getStudentRegistrationNumber(student.data).toLowerCase();
      const department = getStudentDepartment(student.data).toLowerCase();

      return (
        name.includes(lowered) ||
        reg.includes(lowered) ||
        department.includes(lowered)
      );
    });
  }, [departmentFilter, searchQuery, students]);

  const todayStatus = useMemo(
    () => getTodayStatusRows(filteredStudents, availabilityRows),
    [availabilityRows, filteredStudents],
  );

  const upcomingAbsences = useMemo(
    () => getUpcomingAbsences(filteredStudents, availabilityRows),
    [availabilityRows, filteredStudents],
  );

  const heatmap = useMemo(
    () => buildWeeklyAvailabilityHeatmap(filteredStudents, availabilityRows),
    [availabilityRows, filteredStudents],
  );

  const insightSummary = useMemo(
    () => getInsightSummary(filteredStudents, availabilityRows, heatmap),
    [availabilityRows, filteredStudents, heatmap],
  );

  const statSummary = useMemo(
    () =>
      getStatSummary(filteredStudents, availabilityRows, todayStatus, heatmap),
    [availabilityRows, filteredStudents, heatmap, todayStatus],
  );

  const selectedWindowBreakdown = useMemo(() => {
    if (!selectedWindow) {
      return [];
    }

    return getBandAvailabilityBreakdown(
      filteredStudents,
      availabilityRows,
      selectedWindow.dayOrder,
      selectedWindow.timeLabel,
    );
  }, [availabilityRows, filteredStudents, selectedWindow]);

  const selectedStudent = useMemo(
    () => students.find((student) => student.id === selectedStudentId) ?? null,
    [selectedStudentId, students],
  );

  const selectedStudentSummary = useMemo(
    () =>
      selectedStudent
        ? getStudentBreakdown(selectedStudent, availabilityRows)
        : null,
    [availabilityRows, selectedStudent],
  );

  const highlightedStudents = todayStatus.slice(0, 3);
  const showInspector = Boolean(selectedWindow || selectedStudentSummary);

  if (loading) {
    return (
      <section className="app-panel p-6 sm:p-8">
        <p className="eyebrow">Admin / Availability insights</p>
        <h1 className="section-title mt-4">Loading availability insights...</h1>
      </section>
    );
  }

  if (error) {
    return (
      <section className="app-panel p-6 sm:p-8">
        <p className="eyebrow">Admin / Availability insights</p>
        <h1 className="section-title mt-4">Availability insights unavailable</h1>
        <p className="section-copy mt-4">{error}</p>
      </section>
    );
  }

  return (
    <section className="app-panel overflow-hidden p-6 sm:p-7">
      <div className="flex flex-col gap-5 border-b border-app-border/80 pb-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-app-muted">Admin</p>
          <p className="eyebrow mt-2">Availability Insights</p>
          <h1 className="mt-3 text-[2.65rem] font-semibold tracking-[-0.05em] text-brand-700">
            Student Availability Heatmap
          </h1>
          <p className="mt-2 max-w-xl text-[1.02rem] leading-7 text-app-muted">
            Real-time network capacity and academic blockage patterns for
            cohort-level decision making.
          </p>
        </div>

        <div className="flex flex-col gap-3 lg:min-w-[360px] lg:max-w-[360px]">
          <div className="flex flex-wrap gap-3">
            <button
              className={`btn-secondary min-w-[112px] justify-center ${
                viewMode === "grid" ? "border-brand-700 bg-white text-brand-700" : ""
              }`}
              onClick={() => setViewMode("grid")}
            >
              Grid View
            </button>
            <button
              className={`btn-secondary min-w-[112px] justify-center ${
                viewMode === "absences"
                  ? "border-brand-700 bg-white text-brand-700"
                  : ""
              }`}
              onClick={() => setViewMode("absences")}
            >
              Absences
            </button>
            <div className="relative min-w-[180px] flex-1">
              <select
                className="h-full w-full appearance-none rounded-full border border-app-border bg-white px-5 py-3 pr-10 text-sm font-semibold text-brand-700 shadow-[0_8px_20px_rgba(21,67,91,0.06)] outline-none transition-colors hover:border-brand-300"
                value={departmentFilter}
                onChange={(event) => setDepartmentFilter(event.target.value)}
              >
                {departmentOptions.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs text-brand-500">
                ▾
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        <div className="space-y-5">
          <article className="rounded-[24px] border border-app-border bg-white px-5 py-5 shadow-[0_12px_30px_rgba(21,67,91,0.06)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="muted-label">Today&apos;s Status</p>
                <h2 className="mt-2 max-w-[12rem] text-[2.2rem] font-semibold leading-[1.05] tracking-[-0.05em] text-brand-700">
                  Who is free today?
                </h2>
              </div>
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#d9eff7] text-lg text-brand-700">
                ⌘
              </span>
            </div>

            <div className="mt-5 space-y-3">
              <div className="mb-2">
                <input
                  className="input-field rounded-[18px] bg-white"
                  placeholder="Search student name, reg no, or department..."
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                />
              </div>

              {highlightedStudents.map((student) => (
                <button
                  key={student.id}
                  className="flex w-full items-center justify-between gap-3 rounded-[18px] border border-app-border bg-[#fbfcfd] px-4 py-3 text-left transition-colors hover:bg-white"
                  onClick={() => setSelectedStudentId(student.id)}
                >
                  <div className="flex items-center gap-3">
                    {avatarMap[student.registrationNumber] ? (
                      <div className="relative h-11 w-11 overflow-hidden rounded-full bg-[#eaf1f5]">
                        <Image
                          src={avatarMap[student.registrationNumber]}
                          alt={`${student.name} avatar`}
                          fill
                          sizes="44px"
                          className="object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#eaf1f5] text-[0.7rem] font-semibold text-brand-700">
                        {student.name
                          .split(" ")
                          .map((part) => part[0])
                          .join("")}
                      </div>
                    )}
                    <div>
                      <p className="text-[0.95rem] font-semibold leading-5 text-brand-700">
                        {student.name}
                      </p>
                      <p className="text-xs text-app-muted">{student.reason}</p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef7f2] px-3 py-1 text-xs font-semibold text-brand-700">
                    <span className={`status-dot ${student.tone}`} aria-hidden="true" />
                    {student.status}
                  </span>
                </button>
              ))}
            </div>

            <Link
              href="/admin/students"
              className="btn-secondary mt-5 flex w-full justify-center bg-white"
            >
              View all {filteredStudents.length} students
            </Link>
          </article>

          <article className="rounded-[24px] border border-app-border bg-white px-5 py-5 shadow-[0_12px_30px_rgba(21,67,91,0.06)]">
            <h3 className="text-[1.55rem] font-semibold tracking-[-0.04em] text-brand-700">
              Upcoming Absences
            </h3>

            <div className="mt-5 space-y-5">
              {upcomingAbsences.length === 0 ? (
                <p className="text-sm text-app-muted">
                  No upcoming absences recorded for this cohort.
                </p>
              ) : (
                upcomingAbsences.slice(0, 2).map((item, index) => (
                  <div key={item.id} className="flex gap-3">
                    <div
                      className={`mt-1 h-12 w-1 rounded-full ${
                        index === 0 ? "bg-[#db5d4f]" : "bg-[#7d8d98]"
                      }`}
                    />
                    <div>
                      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-app-muted">
                        {formatDateLabel(item.dateLabel.split(" to ")[0])}
                      </p>
                      <p className="mt-1 text-[1rem] font-semibold text-brand-700">
                        {item.title}
                      </p>
                      <p className="text-sm leading-6 text-app-muted">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </article>

          <article className="overflow-hidden rounded-[22px] bg-[linear-gradient(160deg,#143b4a_0%,#1f5467_100%)] px-5 py-5 text-white shadow-[0_18px_35px_rgba(20,59,74,0.24)]">
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[#c4dde6]">
              Network Capacity
            </p>
            <p className="mt-3 text-[3rem] font-semibold leading-none tracking-[-0.06em]">
              {heatmap.capacityPercent}%
            </p>
            <p className="mt-3 max-w-[14rem] text-sm leading-6 text-[#d4e6ec]">
              Students are most available on {statSummary.bestDay}s in the
              current cohort view.
            </p>
          </article>
        </div>

        <div className="rounded-[26px] border border-app-border bg-white px-5 py-5 shadow-[0_12px_30px_rgba(21,67,91,0.06)] sm:px-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 className="text-[2.1rem] font-semibold tracking-[-0.05em] text-brand-700">
                Weekly Availability Forecast
              </h2>
              <p className="mt-2 text-[0.98rem] leading-7 text-app-muted">
                Heatmap based on academic schedules and reported leave.
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs font-semibold text-app-muted">
              <span className="inline-flex items-center gap-2">
                <span className="status-dot busy" />
                Busy
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="status-dot available" />
                Free
              </span>
            </div>
          </div>

          {viewMode === "grid" ? (
            <div className="mt-8 overflow-x-auto">
              <div className="grid min-w-[560px] grid-cols-[74px_repeat(7,minmax(0,1fr))] gap-2.5 text-center">
                <div />
                {heatmap.days.map((day) => (
                  <div
                    key={day}
                    className="pb-3 text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-[#8ca1ac]"
                  >
                    {day}
                  </div>
                ))}

                {heatmap.times.map((time, rowIndex) => (
                  <div key={time} className="contents">
                    <div className="flex items-center justify-end pr-3 text-[0.76rem] font-semibold text-[#8ca1ac]">
                      {time}
                    </div>
                    {heatmap.cells[rowIndex].map((cell, columnIndex) => (
                      <button
                        key={`${time}-${heatmap.days[columnIndex]}`}
                        className={`availability-cell ${
                          cell === "free"
                            ? "free"
                            : cell === "mixed"
                              ? "mixed"
                              : cell === "busy"
                                ? "busy"
                                : "border border-dashed border-app-border bg-white"
                        }`}
                        title={`${heatmap.days[columnIndex]} ${time}`}
                        onClick={() =>
                          setSelectedWindow({
                            dayOrder: columnIndex + 1,
                            dayLabel: AVAILABILITY_DAY_LABELS[columnIndex],
                            timeLabel: time,
                          })
                        }
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {upcomingAbsences.length === 0 ? (
                <div className="soft-stat md:col-span-2">
                  <p className="text-sm text-app-muted">
                    No upcoming absence windows are currently recorded.
                  </p>
                </div>
              ) : (
                upcomingAbsences.map((item) => (
                  <div key={item.id} className="soft-stat">
                    <p className="muted-label">
                      {formatDateLabel(item.dateLabel.split(" to ")[0])}
                    </p>
                    <p className="mt-2 text-lg font-semibold text-brand-700">
                      {item.title}
                    </p>
                    <p className="mt-2 text-sm text-app-muted">
                      {item.subtitle}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <div className="soft-stat">
              <p className="muted-label">Strategy Tip</p>
              <p className="mt-3 text-sm leading-6 text-app-muted">
                {insightSummary.strategy}
              </p>
            </div>
            <div className="soft-stat">
              <p className="muted-label">Constraint Alert</p>
              <p className="mt-3 text-sm leading-6 text-app-muted">
                {insightSummary.constraint}
              </p>
            </div>
          </div>

          {showInspector ? (
            <div className="mt-6 grid gap-4 lg:grid-cols-[1.08fr_0.92fr]">
              <article className="soft-stat">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="muted-label">Selected Window</p>
                    <h3 className="mt-2 text-xl font-semibold text-brand-700">
                      {selectedWindow
                        ? `${selectedWindow.dayLabel} · ${selectedWindow.timeLabel}`
                        : "Window not selected"}
                    </h3>
                  </div>
                  {selectedWindow ? <span className="chip">Live Drilldown</span> : null}
                </div>

                {selectedWindow ? (
                  <div className="mt-4 space-y-3">
                    {selectedWindowBreakdown.slice(0, 4).map((student) => (
                      <button
                        key={student.registrationNumber}
                        className="flex w-full items-center justify-between gap-3 rounded-[16px] border border-app-border bg-white px-4 py-3 text-left"
                        onClick={() => setSelectedStudentId(student.id)}
                      >
                        <div>
                          <p className="text-sm font-semibold text-brand-700">
                            {student.name}
                          </p>
                          <p className="text-xs text-app-muted">{student.reason}</p>
                        </div>
                        <span className="chip">
                          <span
                            className={`status-dot ${student.tone}`}
                            aria-hidden="true"
                          />
                          {student.status}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 text-sm leading-6 text-app-muted">
                    Click a heatmap block to inspect the exact students affected
                    in that time slot.
                  </p>
                )}
              </article>

              <article className="soft-stat">
                <p className="muted-label">Student Snapshot</p>
                {selectedStudentSummary ? (
                  <div className="mt-4 space-y-3">
                    <div>
                      <h3 className="text-xl font-semibold text-brand-700">
                        {selectedStudentSummary.name}
                      </h3>
                      <p className="mt-1 text-sm text-app-muted">
                        {selectedStudentSummary.program} ·{" "}
                        {selectedStudentSummary.department}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className="chip">
                        {selectedStudentSummary.registrationNumber}
                      </span>
                      <span className="chip">
                        Semester {selectedStudentSummary.semester || "N/A"}
                      </span>
                      <span className="chip">{selectedStudentSummary.status}</span>
                    </div>
                    <p className="text-sm leading-6 text-app-muted">
                      {selectedStudentSummary.reason}
                    </p>
                  </div>
                ) : (
                  <p className="mt-4 text-sm leading-6 text-app-muted">
                    Select a student from the list or a slot breakdown to inspect
                    individual details.
                  </p>
                )}
              </article>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
