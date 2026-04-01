"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CircleAlert,
  Clock3,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  buildAcademicDayStatusMap,
  extractAcademicDayStatusRows,
  getAcademicDayStatus,
  type AcademicDayStatus,
} from "@/lib/academic-calendar";
import {
  getCurrentAvailabilitySummary,
  getUpcomingAbsences,
  normalizeAvailabilityRecords,
  type StudentRow,
} from "@/lib/availability";
import {
  getStudentDepartment,
  getStudentName,
  getStudentProfileMeta,
  getStudentProgram,
  getStudentRegistrationNumber,
  getStudentYearLabel,
} from "@/lib/student-data";

type MeetingRow = {
  id: string;
  title: string;
  description?: string | null;
  date: string;
  time: string;
  location?: string | null;
};

type AvailabilityDbRow = {
  id?: string;
  netid?: string;
  data?: Record<string, unknown> | null;
  status?: string | null;
  reason?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  customReason?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  custom_reason?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

type AdminStudentSnapshot = {
  id: string;
  name: string;
  registrationNumber: string;
  department: string;
  program: string;
  year: string;
  tone: "available" | "busy";
  status: string;
  reason: string;
};

type ActivityItem = {
  id: string;
  label: string;
  meta: string;
  timeLabel: string;
  tone: "neutral" | "positive" | "warning";
};

function notNull<T>(value: T | null): value is T {
  return value !== null;
}

function toDateTimeValue(date: string, time?: string | null) {
  if (!date) {
    return Number.NaN;
  }

  return new Date(`${date}T${time || "00:00"}:00`).getTime();
}

function formatDateLabel(date: string, time?: string | null) {
  const value = toDateTimeValue(date, time);
  if (!Number.isFinite(value)) {
    return date;
  }

  return new Date(value).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: time ? "numeric" : undefined,
    minute: time ? "2-digit" : undefined,
  });
}

function formatRelativeTime(isoLike: string) {
  const value = new Date(isoLike).getTime();
  if (!Number.isFinite(value)) {
    return isoLike;
  }

  const diffMs = Date.now() - value;
  const diffMinutes = Math.round(diffMs / 60000);

  if (diffMinutes < 1) {
    return "Just now";
  }
  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }

  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }

  const diffDays = Math.round(diffHours / 24);
  return `${diffDays}d ago`;
}

function toDayKey(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

function resolveAcademicStatus(
  students: StudentRow[],
  academicDayMap: Map<string, AcademicDayStatus>,
  now: Date,
) {
  const dateKey = now.toISOString().slice(0, 10);
  const mapped = academicDayMap.get(dateKey);
  if (mapped) {
    return mapped;
  }

  const dayOrderCounts = new Map<number, number>();

  for (const student of students) {
    const status = getAcademicDayStatus(student.data, academicDayMap, now);
    if (status.isHoliday) {
      return status;
    }

    if (status.dayOrder) {
      dayOrderCounts.set(status.dayOrder, (dayOrderCounts.get(status.dayOrder) ?? 0) + 1);
    }
  }

  let topDayOrder: number | null = null;
  let topCount = 0;
  for (const [dayOrder, count] of dayOrderCounts) {
    if (count > topCount) {
      topDayOrder = dayOrder;
      topCount = count;
    }
  }

  if (topDayOrder) {
    return {
      date: dateKey,
      dayOrder: topDayOrder,
      isHoliday: false,
      title: null,
      source: "attendance" as const,
    };
  }

  return {
    date: dateKey,
    dayOrder: null,
    isHoliday: false,
    title: null,
    source: "unknown" as const,
  };
}

function toneClasses(tone: "available" | "busy") {
  if (tone === "available") {
    return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100";
  }

  return "bg-rose-50 text-rose-700 ring-1 ring-rose-100";
}

function activityToneClasses(tone: ActivityItem["tone"]) {
  if (tone === "positive") {
    return "bg-emerald-500";
  }
  if (tone === "warning") {
    return "bg-amber-500";
  }
  return "bg-slate-400";
}

function StatCard({
  label,
  value,
  helper,
}: {
  label: string;
  value: string | number;
  helper: string;
}) {
  return (
    <div className="min-w-0 overflow-hidden rounded-[24px] border border-[#e8eef2] bg-white px-5 py-5 shadow-[0_16px_40px_rgba(15,23,42,0.05)]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#91a3af]">
        {label}
      </p>
      <div className="mt-3 text-[34px] font-semibold tracking-[-0.05em] text-[#223846]">
        {value}
      </div>
      <p className="mt-1 text-sm text-[#7a919d]">{helper}</p>
    </div>
  );
}

function QueueCard({
  title,
  rows,
  totalCount,
  page,
  totalPages,
  onPrevious,
  onNext,
  emptyLabel,
}: {
  title: string;
  rows: AdminStudentSnapshot[];
  totalCount?: number;
  page?: number;
  totalPages?: number;
  onPrevious?: () => void;
  onNext?: () => void;
  emptyLabel: string;
}) {
  const visibleCount = rows.length;
  const countLabel = totalCount ?? visibleCount;

  return (
    <div className="min-w-0 overflow-hidden rounded-[28px] border border-[#e8eef2] bg-white p-5 shadow-[0_18px_50px_rgba(15,23,42,0.05)]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="min-w-0 text-lg font-semibold tracking-[-0.03em] text-[#243845]">
          {title}
        </h2>
        <div className="flex items-center gap-2">
          {typeof page === "number" && typeof totalPages === "number" && totalPages > 1 ? (
            <div className="flex items-center gap-1 rounded-full border border-[#e3ebf0] bg-white px-1 py-1">
              <button
                type="button"
                onClick={onPrevious}
                disabled={page <= 1}
                className="rounded-full px-2 py-1 text-[11px] font-semibold text-[#6d8794] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Prev
              </button>
              <span className="px-1 text-[11px] font-semibold text-[#6d8794]">
                {page}/{totalPages}
              </span>
              <button
                type="button"
                onClick={onNext}
                disabled={page >= totalPages}
                className="rounded-full px-2 py-1 text-[11px] font-semibold text-[#6d8794] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          ) : null}
          <span className="rounded-full bg-[#f3f7f9] px-3 py-1 text-xs font-semibold text-[#6d8794]">
            {countLabel}
          </span>
        </div>
      </div>

      <div className="space-y-3 min-w-0">
        {rows.length === 0 ? (
          <div className="rounded-[20px] border border-dashed border-[#dbe5ea] bg-[#fbfdfe] px-4 py-6 text-sm text-[#7a919d]">
            {emptyLabel}
          </div>
        ) : (
          rows.map((row) => (
            <div
              key={row.id}
              className="min-w-0 overflow-hidden rounded-[20px] border border-[#edf2f5] bg-[#fbfdfe] px-4 py-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#243845]">
                    {row.name}
                  </p>
                  <p className="mt-1 truncate text-xs text-[#7a919d]">
                    {row.registrationNumber} • {row.department}
                  </p>
                  <p className="mt-1 truncate text-xs text-[#8ea2ad]">
                    {row.program}
                    {row.year ? ` • ${row.year}` : ""}
                  </p>
                </div>

                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold ${toneClasses(
                    row.tone,
                  )}`}
                >
                  {row.status}
                </span>
              </div>
              <p className="mt-3 text-sm text-[#58707d]">{row.reason}</p>
            </div>
          ))
        )}
      </div>

      {totalCount !== undefined && totalCount > visibleCount ? (
        <p className="mt-4 text-xs font-medium text-[#8aa0ad]">
          Showing {visibleCount} of {totalCount}.
        </p>
      ) : null}
    </div>
  );
}

export default function AdminDashboard() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [availabilityRecords, setAvailabilityRecords] = useState<AvailabilityDbRow[]>([]);
  const [meetings, setMeetings] = useState<MeetingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [availablePage, setAvailablePage] = useState(1);
  const [busyPage, setBusyPage] = useState(1);

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      if (!supabase) {
        setLoading(false);
        return;
      }

      const [{ data: studentsData }, { data: availabilityData }, { data: meetingsData }] =
        await Promise.all([
          supabase.from("students").select("id, netid, data"),
          supabase.from("availability").select("*"),
          supabase.from("meetings").select("*").order("date", { ascending: true }),
        ]);

      if (cancelled) {
        return;
      }

      setStudents(((studentsData ?? []) as StudentRow[]) ?? []);
      setAvailabilityRecords(((availabilityData ?? []) as AvailabilityDbRow[]) ?? []);
      setMeetings(((meetingsData ?? []) as MeetingRow[]) ?? []);
      setLoading(false);
    }

    loadDashboard();

    return () => {
      cancelled = true;
    };
  }, []);

  const now = useMemo(() => new Date(), []);
  const availabilityRows = useMemo(
    () =>
      normalizeAvailabilityRecords(
        availabilityRecords.map((record) => ({
          ...record,
          id: record.id ?? undefined,
          netid: record.netid ?? undefined,
        })),
      ),
    [availabilityRecords],
  );

  const academicDayMap = useMemo(() => {
    const rows = students.flatMap((student) => extractAcademicDayStatusRows(student.data));
    return buildAcademicDayStatusMap(rows);
  }, [students]);

  const studentSnapshots = useMemo<AdminStudentSnapshot[]>(() => {
    const availabilityMap = new Map(
      availabilityRows.map((row) => [row.netid, row.data]),
    );

    return students
      .map((student) => {
        const summary = getCurrentAvailabilitySummary(
          student,
          availabilityMap,
          academicDayMap,
          now,
        );

        return {
          id: student.id,
          name: getStudentName(student.data),
          registrationNumber: getStudentRegistrationNumber(student.data),
          department: getStudentDepartment(student.data),
          program: getStudentProgram(student.data),
          year: getStudentYearLabel(student.data),
          tone: summary.status as "available" | "busy",
          status: summary.label,
          reason: summary.reason,
        };
      })
      .sort((left, right) => left.name.localeCompare(right.name));
  }, [academicDayMap, availabilityRows, now, students]);

  const availableNow = useMemo(
    () => studentSnapshots.filter((row) => row.tone === "available"),
    [studentSnapshots],
  );
  const busyNow = useMemo(
    () => studentSnapshots.filter((row) => row.tone === "busy"),
    [studentSnapshots],
  );
  const queuePageSize = 4;
  const availableTotalPages = Math.max(1, Math.ceil(availableNow.length / queuePageSize));
  const busyTotalPages = Math.max(1, Math.ceil(busyNow.length / queuePageSize));
  const safeAvailablePage = Math.min(availablePage, availableTotalPages);
  const safeBusyPage = Math.min(busyPage, busyTotalPages);

  const pagedAvailableNow = useMemo(() => {
    const start = (safeAvailablePage - 1) * queuePageSize;
    return availableNow.slice(start, start + queuePageSize);
  }, [availableNow, safeAvailablePage]);

  const pagedBusyNow = useMemo(() => {
    const start = (safeBusyPage - 1) * queuePageSize;
    return busyNow.slice(start, start + queuePageSize);
  }, [busyNow, safeBusyPage]);
  const upcomingAbsences = useMemo(
    () => getUpcomingAbsences(students, availabilityRows, now).slice(0, 4),
    [availabilityRows, now, students],
  );
  const currentAcademicDayStatus = useMemo(
    () => resolveAcademicStatus(students, academicDayMap, now),
    [academicDayMap, now, students],
  );

  const upcomingMeetings = useMemo(() => {
    const todayKey = toDayKey(now);
    return meetings
      .filter((meeting) => meeting.date >= todayKey)
      .sort(
        (left, right) =>
          toDateTimeValue(left.date, left.time) - toDateTimeValue(right.date, right.time),
      )
      .slice(0, 3);
  }, [meetings, now]);

  const recentUpdates = useMemo<ActivityItem[]>(() => {
    const profileUpdates = students
      .map((student) => {
        const profile = getStudentProfileMeta(student.data);
        if (!profile.updatedAt) {
          return null;
        }

        return {
          id: `profile-${student.id}`,
          label: `${getStudentName(student.data)} updated profile`,
          meta: profile.primaryDomain || "Profile updated",
          timeLabel: formatRelativeTime(profile.updatedAt),
          tone: "neutral" as const,
          sortKey: new Date(profile.updatedAt).getTime(),
        };
      })
      .filter(notNull);

    const availabilityUpdates = availabilityRecords
      .map((record) => {
        const timestamp = record.updated_at || record.created_at;
        if (!timestamp || !record.netid) {
          return null;
        }

        const student =
          students.find(
            (row) =>
              getStudentRegistrationNumber(row.data) === record.netid ||
              row.netid === record.netid,
          ) ?? null;

        const label = student
          ? `${getStudentName(student.data)} updated availability`
          : `${record.netid} updated availability`;

        const meta =
          record.custom_reason ||
          record.customReason ||
          record.reason ||
          record.status ||
          "Availability changed";

        return {
          id: `availability-${record.id ?? record.netid}`,
          label,
          meta: String(meta),
          timeLabel: formatRelativeTime(timestamp),
          tone: "warning" as const,
          sortKey: new Date(timestamp).getTime(),
        };
      })
      .filter(notNull);

    return [...profileUpdates, ...availabilityUpdates]
      .sort((left, right) => right.sortKey - left.sortKey)
      .slice(0, 4)
      .map((entry) => {
        const { sortKey, ...item } = entry;
        void sortKey;
        return item;
      });
  }, [availabilityRecords, students]);

  if (loading) {
    return (
      <section className="flex min-h-[70vh] items-center justify-center">
        <div className="rounded-2xl border border-[#e8eef2] bg-white px-5 py-4 text-sm text-[#6d8794] shadow-[0_16px_40px_rgba(15,23,42,0.05)]">
          Loading dashboard...
        </div>
      </section>
    );
  }

  return (
    <section className="w-full max-w-full overflow-x-hidden space-y-4 p-0 sm:space-y-6 sm:p-2">
      <div className="min-w-0 overflow-hidden rounded-[24px] border border-[#e8eef2] bg-white px-4 py-5 shadow-[0_18px_50px_rgba(15,23,42,0.06)] sm:rounded-[28px] sm:px-8 sm:py-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8aa0ad]">
              Admin Dashboard
            </p>
            <h1 className="mt-3 text-[1.85rem] font-semibold tracking-[-0.06em] text-[#223846] sm:text-[2.2rem]">
              Dashboard Overview
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#6d8794]">
              One-screen operational view for today’s student network status.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <span className="rounded-full border border-[#e5edf2] bg-[#f7fafc] px-3 py-2 text-xs font-medium text-[#4f6774] sm:px-4 sm:text-sm">
              {currentAcademicDayStatus.isHoliday
                ? currentAcademicDayStatus.title || "Holiday"
                : currentAcademicDayStatus.dayOrder
                  ? `Day Order ${currentAcademicDayStatus.dayOrder}`
                  : "Day Order Unknown"}
            </span>
            <span className="rounded-full border border-[#e5edf2] bg-[#f7fafc] px-3 py-2 text-xs font-medium text-[#4f6774] sm:px-4 sm:text-sm">
              {now.toLocaleString([], {
                weekday: "long",
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
            </span>
          </div>
        </div>
      </div>

      <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Students"
          value={students.length}
          helper="Profiles currently available in the admin network."
        />
        <StatCard
          label="Available Now"
          value={availableNow.length}
          helper="Students free right now for outreach or support."
        />
        <StatCard
          label="Busy Now"
          value={busyNow.length}
          helper="Students in class or manually marked unavailable."
        />
        <StatCard
          label="Upcoming Absences"
          value={upcomingAbsences.length}
          helper="Planned absences that affect near-term scheduling."
        />
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-12">
        <div className="min-w-0 space-y-4 xl:col-span-8">
          <div className="min-w-0 overflow-hidden rounded-[24px] border border-[#e8eef2] bg-white p-4 shadow-[0_18px_50px_rgba(15,23,42,0.05)] sm:rounded-[28px] sm:p-5">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-lg font-semibold tracking-[-0.03em] text-[#243845]">
                  Availability Snapshot
                </h2>
                <p className="mt-1 text-sm text-[#7a919d]">
                  Live queues for students who can be contacted now and those who cannot.
                </p>
              </div>
              <span className="w-fit rounded-full bg-[#f3f7f9] px-3 py-1 text-xs font-semibold text-[#6d8794]">
                {students.length} total
              </span>
            </div>

            <div className="grid min-w-0 gap-4 lg:grid-cols-2">
              <QueueCard
                title="Available Now"
                rows={pagedAvailableNow}
                totalCount={availableNow.length}
                page={safeAvailablePage}
                totalPages={availableTotalPages}
                onPrevious={() => setAvailablePage((page) => Math.max(1, page - 1))}
                onNext={() =>
                  setAvailablePage((page) => Math.min(availableTotalPages, page + 1))
                }
                emptyLabel="No students are currently marked available."
              />
              <QueueCard
                title="Busy / Unavailable"
                rows={pagedBusyNow}
                totalCount={busyNow.length}
                page={safeBusyPage}
                totalPages={busyTotalPages}
                onPrevious={() => setBusyPage((page) => Math.max(1, page - 1))}
                onNext={() => setBusyPage((page) => Math.min(busyTotalPages, page + 1))}
                emptyLabel="Nobody is currently blocked or in class."
              />
            </div>
          </div>
        </div>

        <div className="min-w-0 space-y-4 xl:col-span-4">
          <div className="min-w-0 overflow-hidden rounded-[28px] border border-[#e8eef2] bg-white p-5 shadow-[0_18px_50px_rgba(15,23,42,0.05)]">
            <div className="mb-4 flex items-start gap-3">
              <div className="rounded-2xl bg-[#eef4f7] p-3 text-[#31586b]">
                <CalendarDays className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold tracking-[-0.03em] text-[#243845]">
                  Upcoming Absences
                </h2>
                <p className="mt-1 text-sm text-[#7a919d]">
                  Next planned unavailability windows.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {upcomingAbsences.length === 0 ? (
                <div className="rounded-[20px] border border-dashed border-[#dbe5ea] bg-[#fbfdfe] px-4 py-5 text-sm text-[#7a919d]">
                  No upcoming absences recorded.
                </div>
              ) : (
                upcomingAbsences.map((absence) => (
                  <div
                    key={absence.id}
                    className="rounded-[20px] border border-[#edf2f5] bg-[#fbfdfe] px-4 py-4"
                  >
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8ca0ab]">
                      {absence.dateLabel}
                    </p>
                    <p className="mt-2 text-sm font-semibold text-[#243845]">
                      {absence.title}
                    </p>
                    <p className="mt-1 text-sm text-[#5e7682]">{absence.subtitle}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="min-w-0 overflow-hidden rounded-[28px] border border-[#e8eef2] bg-white p-5 shadow-[0_18px_50px_rgba(15,23,42,0.05)]">
            <div className="mb-4 flex items-start gap-3">
              <div className="rounded-2xl bg-[#eef4f7] p-3 text-[#31586b]">
                <Clock3 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold tracking-[-0.03em] text-[#243845]">
                  Meetings Overview
                </h2>
                <p className="mt-1 text-sm text-[#7a919d]">
                  Upcoming meetings from the shared calendar.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {upcomingMeetings.length === 0 ? (
                <div className="rounded-[20px] border border-dashed border-[#dbe5ea] bg-[#fbfdfe] px-4 py-5 text-sm text-[#7a919d]">
                  No upcoming meetings scheduled.
                </div>
              ) : (
                upcomingMeetings.map((meeting) => (
                  <div
                    key={meeting.id}
                    className="rounded-[20px] border border-[#edf2f5] bg-[#fbfdfe] px-4 py-4"
                  >
                    <p className="text-sm font-semibold text-[#243845]">{meeting.title}</p>
                    <p className="mt-1 text-sm text-[#5e7682]">
                      {formatDateLabel(meeting.date, meeting.time)}
                    </p>
                    {meeting.location ? (
                      <p className="mt-1 text-xs text-[#8ca0ab]">{meeting.location}</p>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="min-w-0 overflow-hidden rounded-[28px] border border-[#e8eef2] bg-white p-5 shadow-[0_18px_50px_rgba(15,23,42,0.05)]">
            <div className="mb-4 flex items-start gap-3">
              <div className="rounded-2xl bg-[#eef4f7] p-3 text-[#31586b]">
                <CircleAlert className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold tracking-[-0.03em] text-[#243845]">
                  Recent Updates
                </h2>
                <p className="mt-1 text-sm text-[#7a919d]">
                  Latest profile and availability changes.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {recentUpdates.length === 0 ? (
                <div className="rounded-[20px] border border-dashed border-[#dbe5ea] bg-[#fbfdfe] px-4 py-5 text-sm text-[#7a919d]">
                  No recent updates captured yet.
                </div>
              ) : (
                recentUpdates.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start gap-3 rounded-[20px] border border-[#edf2f5] bg-[#fbfdfe] px-4 py-4"
                  >
                    <span
                      className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${activityToneClasses(
                        item.tone,
                      )}`}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#243845]">{item.label}</p>
                      <p className="mt-1 truncate text-sm text-[#5e7682]">{item.meta}</p>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-[#8ca0ab]">
                      {item.timeLabel}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
