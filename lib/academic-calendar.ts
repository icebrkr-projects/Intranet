import type { StudentDataBlob } from "@/lib/student-data";
import { CALENDAR_HOLIDAY_FALLBACK } from "@/lib/calendar-holiday-fallback";

type PlannerEntry = {
  date?: string;
  day_order?: number | null;
  is_holiday?: boolean;
  title?: string | null;
};

type PlannerPayload = {
  entries?: PlannerEntry[];
};

export type AcademicDayStatus = {
  date: string;
  dayOrder: number | null;
  isHoliday: boolean;
  title: string | null;
  source: "planner" | "attendance" | "unknown";
};

export type AcademicDayStatusRow = {
  date: string;
  day_order: number | null;
  is_holiday: boolean;
  title: string | null;
  source?: string | null;
};

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getPlannerEntries(data: StudentDataBlob | null | undefined) {
  const planner = data?.academic_planner;
  if (!planner || typeof planner !== "object") {
    return [];
  }

  return Object.values(planner as Record<string, PlannerPayload>)
    .flatMap((value) => (Array.isArray(value?.entries) ? value.entries : []))
    .filter((entry): entry is PlannerEntry => Boolean(entry?.date));
}

export function buildAcademicDayStatusMap(rows: AcademicDayStatusRow[]) {
  return new Map(
    rows
      .filter((row) => row?.date)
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
  );
}

export function extractAcademicDayStatusRows(
  data: StudentDataBlob | null | undefined,
) {
  const byDate = new Map<string, AcademicDayStatusRow>();

  for (const entry of getPlannerEntries(data)) {
    if (!entry.date) {
      continue;
    }

    const normalized: AcademicDayStatusRow = {
      date: entry.date,
      day_order:
        typeof entry.day_order === "number" && Number.isFinite(entry.day_order)
          ? Number(entry.day_order)
          : null,
      is_holiday: Boolean(entry.is_holiday),
      title: entry.title?.trim() || null,
      source: "planner",
    };

    const existing = byDate.get(entry.date);
    if (!existing || normalized.is_holiday || (!existing.day_order && normalized.day_order)) {
      byDate.set(entry.date, normalized);
    }
  }

  return [...byDate.values()];
}

export function getAcademicDayStatus(
  data: StudentDataBlob | null | undefined,
  academicDayMapOrDate?: Map<string, AcademicDayStatus> | Date,
  maybeDate?: Date,
): AcademicDayStatus {
  const hasCentralMapArg = academicDayMapOrDate instanceof Map;
  const academicDayMap =
    academicDayMapOrDate instanceof Date ? undefined : academicDayMapOrDate;
  const date =
    academicDayMapOrDate instanceof Date
      ? academicDayMapOrDate
      : (maybeDate ?? new Date());
  const dateKey = toDateKey(date);
  const centralStatus = academicDayMap?.get(dateKey);
  if (centralStatus) {
    return centralStatus;
  }

  const matchedEntries = getPlannerEntries(data).filter(
    (entry) => entry.date === dateKey,
  );

  if (matchedEntries.length > 0) {
    const holidayEntry = matchedEntries.find((entry) => entry.is_holiday);
    if (holidayEntry) {
      return {
        date: dateKey,
        dayOrder: null,
        isHoliday: true,
        title: holidayEntry.title?.trim() || "Holiday",
        source: "planner",
      };
    }

    const workingEntry = matchedEntries.find(
      (entry) =>
        typeof entry.day_order === "number" &&
        Number.isFinite(entry.day_order) &&
        entry.day_order > 0,
    );

    if (workingEntry) {
      return {
        date: dateKey,
        dayOrder: Number(workingEntry.day_order),
        isHoliday: false,
        title: workingEntry.title?.trim() || null,
        source: "planner",
      };
    }
  }

  const fallbackHolidayTitle = CALENDAR_HOLIDAY_FALLBACK[dateKey];
  if (fallbackHolidayTitle) {
    return {
      date: dateKey,
      dayOrder: null,
      isHoliday: true,
      title: fallbackHolidayTitle,
      source: "planner",
    };
  }

  const todayKey = toDateKey(new Date());
  const attendanceDayOrder = Number(data?.attendance?.day_order);
  if (
    !hasCentralMapArg &&
    dateKey === todayKey &&
    Number.isFinite(attendanceDayOrder) &&
    attendanceDayOrder > 0
  ) {
    return {
      date: dateKey,
      dayOrder: attendanceDayOrder,
      isHoliday: false,
      title: null,
      source: "attendance",
    };
  }

  return {
    date: dateKey,
    dayOrder: null,
    isHoliday: false,
    title: null,
    source: "unknown",
  };
}
