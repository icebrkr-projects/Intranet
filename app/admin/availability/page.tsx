"use client";

import Image from "next/image";
import { useDeferredValue, useEffect, useMemo, useState } from "react";

import {
  type AcademicDayStatus,
  getAcademicDayStatus,
  extractAcademicDayStatusRows,
} from "@/lib/academic-calendar";
import {
  getCurrentAvailabilitySummary,
  getUpcomingAbsences,
  normalizeAvailabilityRecords,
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

type StudentProfileRow = {
  registration_number: string;
  avatar_url: string | null;
};

type FilterState = {
  department: string;
  program: string;
  year: string;
  status: string;
};

type AdminStatusRow = {
  id: string;
  name: string;
  registrationNumber: string;
  department: string;
  program: string;
  year: string;
  semester: string;
  tone: "available" | "busy";
  status: string;
  reason: string;
};

type AvailabilityTab = "available" | "busy" | "upcoming";

function getStatusToneClasses(tone: "available" | "busy") {
  return tone === "available"
    ? {
        badge: "bg-[#eef7f2] text-[#1f7a45]",
        dot: "bg-[#27bd66]",
      }
    : {
        badge: "bg-[#f9ece8] text-[#b0442f]",
        dot: "bg-[#df5a3f]",
      };
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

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

function getFilterOptions(values: string[]) {
  return ["All", ...Array.from(new Set(values.filter(Boolean))).sort()];
}

function formatNowLabel(value: Date) {
  return value.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatTodayLabel(value: Date) {
  return value.toLocaleDateString([], {
    weekday: "long",
    day: "numeric",
    month: "short",
  });
}

function getStudentBreakdown(
  student: StudentRow,
  availabilityRows: AvailabilityRow[],
  academicDayMap: Map<string, AcademicDayStatus>,
  now: Date,
) {
  const reg = getStudentRegistrationNumber(student.data);
  const availability = availabilityRows.find(
    (row) => row.netid === reg || row.netid === student.netid,
  )?.data;
  const summary = getCurrentAvailabilitySummary(
    student,
    new Map(availabilityRows.map((row) => [row.netid, row.data])),
    academicDayMap,
    now,
  );

  return {
    name: getStudentName(student.data),
    registrationNumber: reg,
    department: getStudentDepartment(student.data),
    program: getStudentProgram(student.data),
    semester: getStudentSemester(student.data),
    year: getStudentYearLabel(student.data),
    status: summary.label,
    reason: summary.reason,
    tone: summary.status as "available" | "busy",
    availability,
  };
}

function StudentDetailsModal({
  summary,
  avatarUrl,
  onClose,
}: {
  summary: ReturnType<typeof getStudentBreakdown>;
  avatarUrl?: string;
  onClose: () => void;
}) {
  const statusTone = getStatusToneClasses(summary.tone);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-end bg-[rgba(15,40,52,0.6)] p-4 backdrop-blur-[8px] sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[480px] overflow-y-auto rounded-[26px] bg-white shadow-[0_32px_80px_rgba(15,40,52,0.24)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="relative rounded-t-[26px] bg-[linear-gradient(135deg,#173f4e_0%,#285b6c_100%)] px-6 pb-6 pt-7">
          <button
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border-none bg-white/15 text-xl font-semibold text-white transition-colors hover:bg-white/25"
            onClick={onClose}
            aria-label="Close student details"
          >
            ×
          </button>

          <div className="flex items-center gap-4">
            {avatarUrl ? (
              <div className="relative h-16 w-16 overflow-hidden rounded-full border-[2.5px] border-white/25 bg-white/10">
                <Image
                  src={avatarUrl}
                  alt={`${summary.name} avatar`}
                  fill
                  sizes="64px"
                  className="object-cover"
                />
              </div>
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full border-[2.5px] border-white/25 bg-white/10 text-lg font-semibold text-white">
                {summary.name
                  .split(" ")
                  .map((part) => part[0])
                  .join("")
                  .slice(0, 2)}
              </div>
            )}

            <div>
              <p className="text-[1.15rem] font-semibold text-white">
                {summary.name}
              </p>
              <p className="mt-1 text-xs tracking-[0.04em] text-white/65">
                {summary.registrationNumber}
              </p>
              <span
                className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  summary.tone === "available"
                    ? "bg-[rgba(39,189,102,0.22)] text-[#8cd8a6]"
                    : "bg-[rgba(223,90,63,0.2)] text-[#ffb2a2]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    summary.tone === "available"
                      ? "bg-[#27bd66]"
                      : "bg-[#ff7f66]"
                  }`}
                />
                {summary.tone === "available" ? "Available Now" : summary.status}
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-5 px-6 py-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[18px] border border-app-border bg-[#fbfcfd] px-4 py-3">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-app-muted">
                Department
              </p>
              <p className="mt-2 text-sm font-semibold text-brand-700">
                {summary.department || "Not available"}
              </p>
            </div>
            <div className="rounded-[18px] border border-app-border bg-[#fbfcfd] px-4 py-3">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-app-muted">
                Program
              </p>
              <p className="mt-2 text-sm font-semibold text-brand-700">
                {summary.program || "Not available"}
              </p>
            </div>
            <div className="rounded-[18px] border border-app-border bg-[#fbfcfd] px-4 py-3">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-app-muted">
                Year
              </p>
              <p className="mt-2 text-sm font-semibold text-brand-700">
                {summary.year || `Semester ${summary.semester || "N/A"}`}
              </p>
            </div>
            <div className="rounded-[18px] border border-app-border bg-[#fbfcfd] px-4 py-3">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-app-muted">
                Current Status
              </p>
              <span
                className={`mt-2 inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${statusTone.badge}`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${statusTone.dot}`}
                  aria-hidden="true"
                />
                {summary.status}
              </span>
            </div>
          </div>

          {summary.availability?.startDate || summary.availability?.endDate ? (
            <div className="rounded-[20px] border border-app-border bg-[#fbfcfd] px-4 py-4">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-app-muted">
                Saved Availability Window
              </p>
              <p className="mt-3 text-sm leading-6 text-brand-700">
                {summary.availability?.startDate || "N/A"} to{" "}
                {summary.availability?.endDate || "N/A"}
              </p>
              {summary.reason ? (
                <p className="mt-2 text-sm leading-6 text-app-muted">
                  {summary.reason}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function StudentQueueCard({
  title,
  count,
  accent,
  rows,
  avatarMap,
  onSelect,
  emptyState,
  page,
  totalPages,
  onPrevPage,
  onNextPage,
}: {
  title: string;
  count: number;
  accent: "available" | "busy";
  rows: AdminStatusRow[];
  avatarMap: Record<string, string>;
  onSelect: (id: string) => void;
  emptyState: string;
  page: number;
  totalPages: number;
  onPrevPage: () => void;
  onNextPage: () => void;
}) {
  const tone = getStatusToneClasses(accent);

  return (
    <article className="bg-white">
      <div className="border-b border-app-border/80 px-5 py-5 sm:px-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="muted-label">{title}</p>
            <h2 className="mt-2 text-[1.45rem] font-semibold tracking-[-0.05em] text-brand-700">
              {count} students
            </h2>
          </div>
          <div className={`inline-flex min-w-[76px] justify-center rounded-full px-3 py-2 text-sm font-semibold ${tone.badge}`}>
            {count}
          </div>
        </div>
      </div>

      <div className="max-h-[620px] space-y-3 overflow-y-auto px-5 py-5 sm:px-6">
        {rows.length === 0 ? (
          <div className="rounded-[22px] border border-dashed border-app-border bg-[#f9fbfc] px-5 py-8 text-sm leading-6 text-app-muted">
            {emptyState}
          </div>
        ) : (
          rows.map((student) => (
            <button
              key={student.id}
              className="flex w-full items-center justify-between gap-3 rounded-[22px] border border-app-border bg-[#fbfcfd] px-4 py-4 text-left transition-all hover:-translate-y-[1px] hover:bg-white hover:shadow-[0_14px_28px_rgba(21,67,91,0.08)]"
              onClick={() => onSelect(student.id)}
            >
              <div className="flex min-w-0 items-center gap-3">
                {avatarMap[student.registrationNumber] ? (
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-[#eaf1f5]">
                    <Image
                      src={avatarMap[student.registrationNumber]}
                      alt={`${student.name} avatar`}
                      fill
                      sizes="48px"
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#eaf1f5] text-[0.72rem] font-semibold text-brand-700">
                    {getInitials(student.name)}
                  </div>
                )}

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="text-[0.98rem] font-semibold leading-5 text-brand-700">
                      {student.name}
                    </p>
                    <p className="text-xs tracking-[0.04em] text-app-muted">
                      {student.registrationNumber}
                    </p>
                  </div>
                  <p className="mt-1 truncate text-sm text-app-muted">
                    {student.program} · {student.department}
                  </p>
                  <p className="mt-1 text-sm text-brand-700/82">
                    {student.reason}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${tone.badge}`}>
                  <span className={`h-2 w-2 rounded-full ${tone.dot}`} aria-hidden="true" />
                  {student.status}
                </span>
                <p className="mt-2 text-xs text-app-muted">
                  {student.year || `Semester ${student.semester || "N/A"}`}
                </p>
              </div>
            </button>
          ))
        )}
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between border-t border-app-border/80 px-5 py-4 sm:px-6">
          <p className="text-sm text-app-muted">
            Page {page} of {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <button
              className="btn-secondary px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-45"
              onClick={onPrevPage}
              disabled={page === 1}
            >
              Prev
            </button>
            <button
              className="btn-secondary px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-45"
              onClick={onNextPage}
              disabled={page === totalPages}
            >
              Next
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}

function UpcomingAbsencesPanel({
  rows,
  onSelect,
}: {
  rows: Array<{
    id: string;
    dateLabel: string;
    title: string;
    subtitle: string;
    studentId?: string;
  }>;
  onSelect: (studentId: string) => void;
}) {
  return (
    <article className="bg-white">
      <div className="border-b border-app-border/80 px-5 py-5 sm:px-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="muted-label">Upcoming Absentees</p>
            <h2 className="mt-2 text-[1.45rem] font-semibold tracking-[-0.05em] text-brand-700">
              {rows.length} records
            </h2>
          </div>
          <div className="inline-flex min-w-[76px] justify-center rounded-full bg-[#eff4f7] px-3 py-2 text-sm font-semibold text-brand-700">
            {rows.length}
          </div>
        </div>
      </div>

      <div className="max-h-[620px] space-y-3 overflow-y-auto px-5 py-5 sm:px-6">
        {rows.length === 0 ? (
          <div className="rounded-[22px] border border-dashed border-app-border bg-[#f9fbfc] px-5 py-8 text-sm leading-6 text-app-muted">
            No future absence records for the students currently in scope.
          </div>
        ) : (
          rows.map((item) => {
            const content = (
              <>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-app-muted">
                      {item.dateLabel.includes(" to ")
                        ? `${formatDateLabel(item.dateLabel.split(" to ")[0])} to ${formatDateLabel(
                            item.dateLabel.split(" to ")[1],
                          )}`
                        : formatDateLabel(item.dateLabel)}
                    </p>
                    <p className="mt-2 text-[1rem] font-semibold text-brand-700">
                      {item.title}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-app-muted">
                      {item.subtitle}
                    </p>
                  </div>
                  {item.studentId ? (
                    <span className="shrink-0 rounded-full bg-[#eef6f8] px-3 py-1 text-xs font-semibold text-brand-700">
                      View
                    </span>
                  ) : null}
                </div>
              </>
            );

            return item.studentId ? (
              <button
                key={item.id}
                className="w-full rounded-[20px] border border-app-border bg-[#fbfcfd] px-4 py-4 text-left transition-all hover:-translate-y-[1px] hover:bg-white hover:shadow-[0_14px_28px_rgba(21,67,91,0.08)]"
                onClick={() => onSelect(item.studentId as string)}
              >
                {content}
              </button>
            ) : (
              <div
                key={item.id}
                className="rounded-[20px] border border-app-border bg-[#fbfcfd] px-4 py-4"
              >
                {content}
              </div>
            );
          })
        )}
      </div>
    </article>
  );
}

export default function AdminAvailabilityPage() {
  const PAGE_SIZE = 6;
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [availabilityRows, setAvailabilityRows] = useState<AvailabilityRow[]>(
    [],
  );
  const [avatarMap, setAvatarMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [filters, setFilters] = useState<FilterState>({
    department: "All",
    program: "All",
    year: "All",
    status: "All",
  });
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const [availablePage, setAvailablePage] = useState(1);
  const [busyPage, setBusyPage] = useState(1);
  const [activeTab, setActiveTab] = useState<AvailabilityTab>("available");

  useEffect(() => {
    let cancelled = false;
    let intervalId: number | null = null;

    async function loadData() {
      if (!supabase) {
        setError("Database connection not available. Please check your configuration.");
        setLoading(false);
        return;
      }

      const [studentsResult, availabilityResult, profileResult] = await Promise.all([
        supabase.from("students").select("id, netid, data"),
        supabase.from("availability").select("*"),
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
      setAvailabilityRows(normalizeAvailabilityRecords(availabilityResult.data as Record<string, unknown>[] | null));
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

    intervalId = window.setInterval(() => {
      loadData();
    }, 60_000);

    return () => {
      cancelled = true;
      if (intervalId) {
        window.clearInterval(intervalId);
      }
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCurrentTime(new Date());
    }, 60_000);

    return () => window.clearInterval(timer);
  }, []);

  const academicDayMap = useMemo(
    () =>
      new Map(
        students
          .flatMap((student) => extractAcademicDayStatusRows(student.data))
          .map((row) => [
            row.date,
            {
              date: row.date,
              dayOrder:
                typeof row.day_order === "number" && row.day_order > 0
                  ? row.day_order
                  : null,
              isHoliday: Boolean(row.is_holiday),
              title: row.title?.trim() || null,
              source: "planner" as const,
            },
          ]),
      ),
    [students],
  );

  const statusRows = useMemo<AdminStatusRow[]>(() => {
    const availabilityMap = new Map(
      availabilityRows.map((row) => [row.netid, row.data]),
    );

    return students
      .map((student) => {
        const summary = getCurrentAvailabilitySummary(
          student,
          availabilityMap,
          academicDayMap,
          currentTime,
        );

        return {
          id: student.id,
          name: getStudentName(student.data),
          registrationNumber: getStudentRegistrationNumber(student.data),
          department: getStudentDepartment(student.data),
          program: getStudentProgram(student.data),
          year: getStudentYearLabel(student.data),
          semester: getStudentSemester(student.data),
          tone: summary.status as "available" | "busy",
          status: summary.label,
          reason: summary.reason,
        };
      })
      .sort((left, right) => left.name.localeCompare(right.name));
  }, [academicDayMap, availabilityRows, currentTime, students]);

  const departmentOptions = useMemo(
    () => getFilterOptions(statusRows.map((student) => student.department)),
    [statusRows],
  );
  const programOptions = useMemo(
    () => getFilterOptions(statusRows.map((student) => student.program)),
    [statusRows],
  );
  const yearOptions = useMemo(
    () => getFilterOptions(statusRows.map((student) => student.year)),
    [statusRows],
  );

  const filteredRows = useMemo(() => {
    const lowered = deferredSearchQuery.trim().toLowerCase();

    return statusRows.filter((student) => {
      if (
        filters.department !== "All" &&
        student.department !== filters.department
      ) {
        return false;
      }

      if (filters.program !== "All" && student.program !== filters.program) {
        return false;
      }

      if (filters.year !== "All" && student.year !== filters.year) {
        return false;
      }

      if (filters.status !== "All" && student.tone !== filters.status) {
        return false;
      }

      if (!lowered) {
        return true;
      }

      return (
        student.name.toLowerCase().includes(lowered) ||
        student.registrationNumber.toLowerCase().includes(lowered) ||
        student.department.toLowerCase().includes(lowered) ||
        student.program.toLowerCase().includes(lowered)
      );
    });
  }, [deferredSearchQuery, filters, statusRows]);

  const availableNowRows = useMemo(
    () => filteredRows.filter((student) => student.tone === "available"),
    [filteredRows],
  );
  const busyNowRows = useMemo(
    () => filteredRows.filter((student) => student.tone === "busy"),
    [filteredRows],
  );

  const filteredStudents = useMemo(() => {
    const allowedIds = new Set(filteredRows.map((row) => row.id));
    return students.filter((student) => allowedIds.has(student.id));
  }, [filteredRows, students]);

  const upcomingAbsences = useMemo(
    () => getUpcomingAbsences(filteredStudents, availabilityRows, currentTime),
    [availabilityRows, currentTime, filteredStudents],
  );

  const upcomingAbsenceRows = useMemo(() => {
    const availabilityNetIdByRowId = new Map(
      availabilityRows.map((row) => [row.id, row.netid]),
    );
    const studentIdMap = new Map(
      filteredStudents.map((student) => [
        getStudentRegistrationNumber(student.data),
        student.id,
      ]),
    );

    return upcomingAbsences.map((item) => ({
      ...item,
      studentId: studentIdMap.get(availabilityNetIdByRowId.get(item.id) ?? ""),
    }));
  }, [availabilityRows, filteredStudents, upcomingAbsences]);

  const selectedStudent = useMemo(
    () => students.find((student) => student.id === selectedStudentId) ?? null,
    [selectedStudentId, students],
  );

  const selectedStudentSummary = useMemo(
    () =>
      selectedStudent
        ? getStudentBreakdown(
            selectedStudent,
            availabilityRows,
            academicDayMap,
            currentTime,
          )
        : null,
    [academicDayMap, availabilityRows, currentTime, selectedStudent],
  );

  const availableTotalPages = Math.max(1, Math.ceil(availableNowRows.length / PAGE_SIZE));
  const busyTotalPages = Math.max(1, Math.ceil(busyNowRows.length / PAGE_SIZE));
  const safeAvailablePage = Math.min(availablePage, availableTotalPages);
  const safeBusyPage = Math.min(busyPage, busyTotalPages);
  const currentAcademicDayStatus = (() => {
    const centralStatus = academicDayMap.get(currentTime.toISOString().slice(0, 10));
    if (centralStatus) {
      return centralStatus;
    }

    for (const student of students) {
      const plannerStatus = getAcademicDayStatus(student.data, currentTime);
      if (plannerStatus.source !== "planner") {
        continue;
      }

      if (plannerStatus.isHoliday || plannerStatus.dayOrder) {
        return plannerStatus;
      }
    }

    for (const student of students) {
      const attendanceDayOrder = Number(student.data?.attendance?.day_order);
      if (Number.isFinite(attendanceDayOrder) && attendanceDayOrder > 0) {
        return {
          date: currentTime.toISOString().slice(0, 10),
          dayOrder: attendanceDayOrder,
          isHoliday: false,
          title: null,
          source: "attendance" as const,
        };
      }
    }

    return {
      date: currentTime.toISOString().slice(0, 10),
      dayOrder: null,
      isHoliday: false,
      title: null,
      source: "unknown" as const,
    };
  })();

  const pagedAvailableRows = useMemo(
    () =>
      availableNowRows.slice(
        (safeAvailablePage - 1) * PAGE_SIZE,
        safeAvailablePage * PAGE_SIZE,
      ),
    [availableNowRows, safeAvailablePage],
  );

  const pagedBusyRows = useMemo(
    () => busyNowRows.slice((safeBusyPage - 1) * PAGE_SIZE, safeBusyPage * PAGE_SIZE),
    [busyNowRows, safeBusyPage],
  );

  if (loading) {
    return (
      <section className="p-2 sm:p-3">
        <p className="eyebrow">Admin / Availability insights</p>
        <h1 className="section-title mt-4">Loading availability insights...</h1>
      </section>
    );
  }

  if (error) {
    return (
      <section className="p-2 sm:p-3">
        <p className="eyebrow">Admin / Availability insights</p>
        <h1 className="section-title mt-4">Availability insights unavailable</h1>
        <p className="section-copy mt-4">{error}</p>
      </section>
    );
  }

  return (
    <section className="p-2 sm:p-3">
      <div className="rounded-[26px] border border-app-border/80 bg-white px-5 py-5 shadow-[0_12px_30px_rgba(21,67,91,0.05)] sm:px-6">
        <p className="eyebrow">Student Availability</p>
        <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-[2rem] font-semibold leading-[0.98] tracking-[-0.06em] text-brand-700 sm:text-[2.5rem]">
              Student availability today
            </h1>
            <p className="mt-3 text-[0.98rem] leading-7 text-app-muted">
              See who is available now, who is busy in class, and who has upcoming absence windows.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-3 py-1.5 text-sm font-medium ${
                currentAcademicDayStatus.isHoliday
                  ? "border-[#f1d2ca] bg-[#fdf1ed] text-[#b0442f]"
                  : currentAcademicDayStatus.dayOrder
                    ? "border-[#cfe7d8] bg-[#eef7f2] text-[#1f7a45]"
                    : "border-app-border bg-[#f7fafb] text-app-muted"
              }`}
            >
              {currentAcademicDayStatus.isHoliday
                ? currentAcademicDayStatus.title || "Holiday"
                : currentAcademicDayStatus.dayOrder
                  ? `Day Order ${currentAcademicDayStatus.dayOrder}`
                  : "Day Order Unknown"}
            </span>
            <span className="rounded-full border border-app-border bg-[#f7fafb] px-3 py-1.5 text-sm font-medium text-brand-700">
              Live at {formatNowLabel(currentTime)}
            </span>
            <span className="rounded-full border border-app-border bg-[#f7fafb] px-3 py-1.5 text-sm font-medium text-app-muted">
              {formatTodayLabel(currentTime)}
            </span>
          </div>
        </div>
      </div>

      <article className="mt-4 rounded-[26px] border border-app-border/80 bg-white px-5 py-5 shadow-[0_12px_30px_rgba(21,67,91,0.05)] sm:px-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-2xl">
            <p className="muted-label">Filters</p>
            <h2 className="mt-2 text-[1.45rem] font-semibold tracking-[-0.05em] text-brand-700">
              Find the right students quickly
            </h2>
          </div>

          <button
            className="btn-secondary justify-center"
            onClick={() => {
              setSearchQuery("");
              setAvailablePage(1);
              setBusyPage(1);
              setFilters({
                department: "All",
                program: "All",
                year: "All",
                status: "All",
              });
            }}
          >
            Reset filters
          </button>
        </div>

        <div className="mt-5 grid gap-3 xl:grid-cols-[minmax(0,1.8fr)_repeat(4,minmax(150px,0.78fr))]">
          <label className="rounded-[18px] border border-app-border bg-[#f8fbfc] px-4 py-3">
            <p className="text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-app-muted">
              Search
            </p>
            <input
              className="mt-2 w-full border-none bg-transparent p-0 text-[1rem] text-brand-700 outline-none placeholder:text-[#89a0ab]"
              placeholder="Name, reg no, department, or program"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setAvailablePage(1);
                setBusyPage(1);
              }}
            />
          </label>

          <label className="rounded-[18px] border border-app-border bg-[#f8fbfc] px-4 py-3">
            <p className="text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-app-muted">
              Department
            </p>
            <select
              className="mt-2 w-full border-none bg-transparent p-0 text-[1rem] text-brand-700 outline-none"
              value={filters.department}
              onChange={(event) => {
                setFilters((current) => ({
                  ...current,
                  department: event.target.value,
                }));
                setAvailablePage(1);
                setBusyPage(1);
              }}
            >
              {departmentOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>

          <label className="rounded-[18px] border border-app-border bg-[#f8fbfc] px-4 py-3">
            <p className="text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-app-muted">
              Program
            </p>
            <select
              className="mt-2 w-full border-none bg-transparent p-0 text-[1rem] text-brand-700 outline-none"
              value={filters.program}
              onChange={(event) => {
                setFilters((current) => ({
                  ...current,
                  program: event.target.value,
                }));
                setAvailablePage(1);
                setBusyPage(1);
              }}
            >
              {programOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>

          <label className="rounded-[18px] border border-app-border bg-[#f8fbfc] px-4 py-3">
            <p className="text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-app-muted">
              Year
            </p>
            <select
              className="mt-2 w-full border-none bg-transparent p-0 text-[1rem] text-brand-700 outline-none"
              value={filters.year}
              onChange={(event) => {
                setFilters((current) => ({
                  ...current,
                  year: event.target.value,
                }));
                setAvailablePage(1);
                setBusyPage(1);
              }}
            >
              {yearOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>

          <label className="rounded-[18px] border border-app-border bg-[#f8fbfc] px-4 py-3">
            <p className="text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-app-muted">
              Status
            </p>
            <select
              className="mt-2 w-full border-none bg-transparent p-0 text-[1rem] text-brand-700 outline-none"
              value={filters.status}
              onChange={(event) => {
                setFilters((current) => ({
                  ...current,
                  status: event.target.value,
                }));
                setAvailablePage(1);
                setBusyPage(1);
              }}
            >
              <option value="All">All Statuses</option>
              <option value="available">Available</option>
              <option value="busy">Busy</option>
            </select>
          </label>
        </div>
      </article>

      <section className="mt-4 overflow-hidden rounded-[26px] border border-app-border/80 bg-white shadow-[0_12px_30px_rgba(21,67,91,0.05)]">
        <div className="border-b border-app-border/80 px-4 py-4 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-app-muted">
              <span className="font-semibold text-brand-700">{filteredRows.length}</span>{" "}
              students in the current view
            </p>

            <div className="flex flex-wrap items-center gap-2">
            {[
              {
                key: "available" as const,
                label: "Available",
                count: availableNowRows.length,
                activeClass: "bg-[#eef7f2] text-[#1f7a45] border-[#cfe7d8]",
              },
              {
                key: "busy" as const,
                label: "Busy",
                count: busyNowRows.length,
                activeClass: "bg-[#f9ece8] text-[#b0442f] border-[#f1d2ca]",
              },
              {
                key: "upcoming" as const,
                label: "Upcoming Absentees",
                count: upcomingAbsenceRows.length,
                activeClass: "bg-[#eef6f8] text-brand-700 border-[#d7e5ea]",
              },
            ].map((tab) => {
              const active = activeTab === tab.key;

              return (
                <button
                  key={tab.key}
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                    active
                      ? tab.activeClass
                      : "border-app-border bg-white text-app-muted hover:bg-[#f7fafb]"
                  }`}
                  onClick={() => setActiveTab(tab.key)}
                >
                  {tab.label}
                  <span className="rounded-full bg-white/75 px-2 py-0.5 text-xs text-inherit">
                    {tab.count}
                  </span>
                </button>
              );
            })}
            </div>
          </div>
        </div>

        <div className="p-0">
          {activeTab === "available" ? (
            <StudentQueueCard
              title="Available Queue"
              count={availableNowRows.length}
              accent="available"
              rows={pagedAvailableRows}
              avatarMap={avatarMap}
              onSelect={setSelectedStudentId}
              emptyState="No students are currently available in this view. Try widening the filters or resetting the search."
              page={safeAvailablePage}
              totalPages={availableTotalPages}
              onPrevPage={() => setAvailablePage((current) => Math.max(1, current - 1))}
              onNextPage={() =>
                setAvailablePage((current) => Math.min(availableTotalPages, current + 1))
              }
            />
          ) : null}

          {activeTab === "busy" ? (
            <StudentQueueCard
              title="Busy In Class / Unavailable"
              count={busyNowRows.length}
              accent="busy"
              rows={pagedBusyRows}
              avatarMap={avatarMap}
              onSelect={setSelectedStudentId}
              emptyState="Nobody is currently blocked in this view. The queue is clear."
              page={safeBusyPage}
              totalPages={busyTotalPages}
              onPrevPage={() => setBusyPage((current) => Math.max(1, current - 1))}
              onNextPage={() =>
                setBusyPage((current) => Math.min(busyTotalPages, current + 1))
              }
            />
          ) : null}

          {activeTab === "upcoming" ? (
            <UpcomingAbsencesPanel
              rows={upcomingAbsenceRows}
              onSelect={setSelectedStudentId}
            />
          ) : null}
        </div>
      </section>

      {selectedStudentSummary ? (
        <StudentDetailsModal
          summary={selectedStudentSummary}
          avatarUrl={avatarMap[selectedStudentSummary.registrationNumber]}
          onClose={() => setSelectedStudentId(null)}
        />
      ) : null}
    </section>
  );
}
