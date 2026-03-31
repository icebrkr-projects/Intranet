import {
  getStudentName,
  getStudentRegistrationNumber,
  type StudentDataBlob,
} from "@/lib/student-data";
import {
  getAcademicDayStatus,
  type AcademicDayStatus,
} from "@/lib/academic-calendar";

export type AvailabilityPayload = {
  status?: string;
  reason?: string;
  startDate?: string;
  endDate?: string;
  customReason?: string;
};

export type StudentRow = {
  id: string;
  netid: string;
  data: StudentDataBlob;
};

export type AvailabilityRow = {
  id: string;
  netid: string;
  data: AvailabilityPayload;
};

type AvailabilityRecord = {
  id?: string;
  netid?: string;
  data?: AvailabilityPayload | null;
  status?: string | null;
  reason?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  customReason?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  custom_reason?: string | null;
};

type HeatmapTone = "free" | "mixed" | "busy" | "empty";

export const AVAILABILITY_DAY_LABELS = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const;

const PERIODS = [
  { period: 1, start: "08:00", end: "08:50" },
  { period: 2, start: "08:50", end: "09:40" },
  { period: 3, start: "09:45", end: "10:35" },
  { period: 4, start: "10:40", end: "11:30" },
  { period: 5, start: "11:35", end: "12:25" },
  { period: 6, start: "12:30", end: "13:20" },
  { period: 7, start: "13:25", end: "14:15" },
  { period: 8, start: "14:20", end: "15:10" },
  { period: 9, start: "15:10", end: "16:00" },
  { period: 10, start: "16:00", end: "16:50" },
  { period: 11, start: "16:50", end: "17:30" },
  { period: 12, start: "17:30", end: "18:10" },
];

export const AVAILABILITY_TIME_BANDS = [
  { label: "08:00", periods: [1, 2] },
  { label: "10:00", periods: [3, 4] },
  { label: "12:00", periods: [5, 6] },
  { label: "14:00", periods: [7, 8, 9] },
  { label: "16:00", periods: [10] },
  { label: "17:00", periods: [11] },
];

const BATCH1_GRID: Record<number, Record<number, string>> = {
  1: { 1: "A", 2: "A", 3: "F", 4: "F", 5: "G", 6: "P6", 7: "P7", 8: "P8", 9: "P9", 10: "P10", 11: "L11", 12: "L12" },
  2: { 1: "P11", 2: "P12", 3: "P13", 4: "P14", 5: "P15", 6: "B", 7: "B", 8: "G", 9: "G", 10: "A", 11: "L21", 12: "L22" },
  3: { 1: "C", 2: "C", 3: "A", 4: "D", 5: "B", 6: "P26", 7: "P27", 8: "P28", 9: "P29", 10: "P30", 11: "L31", 12: "L32" },
  4: { 1: "P31", 2: "P32", 3: "P33", 4: "P34", 5: "P35", 6: "D", 7: "D", 8: "B", 9: "E", 10: "C", 11: "L41", 12: "L42" },
  5: { 1: "E", 2: "E", 3: "C", 4: "F", 5: "D", 6: "P46", 7: "P47", 8: "P48", 9: "P49", 10: "P50", 11: "L51", 12: "L52" },
};

const BATCH2_GRID: Record<number, Record<number, string>> = {
  1: { 1: "P1", 2: "P2", 3: "P3", 4: "P4", 5: "P5", 6: "A", 7: "A", 8: "F", 9: "F", 10: "G", 11: "L11", 12: "L12" },
  2: { 1: "B", 2: "B", 3: "G", 4: "G", 5: "A", 6: "P16", 7: "P17", 8: "P18", 9: "P19", 10: "P20", 11: "L21", 12: "L22" },
  3: { 1: "P21", 2: "P22", 3: "P23", 4: "P24", 5: "P25", 6: "C", 7: "C", 8: "A", 9: "D", 10: "B", 11: "L31", 12: "L32" },
  4: { 1: "D", 2: "D", 3: "B", 4: "E", 5: "C", 6: "P36", 7: "P37", 8: "P38", 9: "P39", 10: "P40", 11: "L41", 12: "L42" },
  5: { 1: "P41", 2: "P42", 3: "P43", 4: "P44", 5: "P45", 6: "E", 7: "E", 8: "C", 9: "F", 10: "D", 11: "L51", 12: "L52" },
};

function normalizeSlot(slot: string) {
  return slot.replace(/\s+/g, "").replace(/-+$/, "").toUpperCase();
}

function getDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isRangeActiveOnDate(payload: AvailabilityPayload, date: Date) {
  if (!payload.startDate || !payload.endDate) {
    return false;
  }

  const dateKey = getDateKey(date);
  return payload.startDate <= dateKey && payload.endDate >= dateKey;
}

function getWeekDateForDayOrder(dayOrder: number, reference = new Date()) {
  const current = new Date(reference);
  current.setHours(0, 0, 0, 0);

  const currentDay = current.getDay();
  const mondayOffset = (currentDay + 6) % 7;

  const monday = new Date(current);
  monday.setDate(current.getDate() - mondayOffset);

  const target = new Date(monday);
  target.setDate(monday.getDate() + dayOrder - 1);
  return target;
}

function hasClassInPeriod(data: StudentDataBlob, dayOrder: number, period: number) {
  const batch = String(data?.timetable?.student_info?.batch ?? "1");
  const grid = batch === "1" ? BATCH1_GRID : BATCH2_GRID;
  const slot = grid[dayOrder]?.[period];

  if (!slot) {
    return false;
  }

  const normalizedSlot = normalizeSlot(slot);
  const courses = Array.isArray(data?.timetable?.courses)
    ? (data.timetable.courses as Array<Record<string, unknown>>)
    : [];

  return courses.some((course) => {
    const courseSlot = normalizeSlot(String(course?.slot ?? ""));
    return (
      courseSlot === normalizedSlot ||
      courseSlot.startsWith(normalizedSlot) ||
      normalizedSlot.startsWith(courseSlot)
    );
  });
}

function hasClassRightNow(
  data: StudentDataBlob,
  now: Date,
  academicDayMap?: Map<string, AcademicDayStatus>,
) {
  const academicDay = getAcademicDayStatus(data, academicDayMap, now);
  if (academicDay.isHoliday || !academicDay.dayOrder) {
    return false;
  }
  const dayOrder = academicDay.dayOrder;

  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  for (const period of PERIODS) {
    const [startHour, startMinute] = period.start.split(":").map(Number);
    const [endHour, endMinute] = period.end.split(":").map(Number);
    const startMinutes = startHour * 60 + startMinute;
    const endMinutes = endHour * 60 + endMinute;

    if (
      currentMinutes >= startMinutes &&
      currentMinutes < endMinutes &&
      hasClassInPeriod(data, dayOrder, period.period)
    ) {
      return true;
    }
  }

  return false;
}

export function getAvailabilityPayloadMap(rows: AvailabilityRow[]) {
  return new Map(rows.map((row) => [row.netid, row.data]));
}

export function normalizeAvailabilityRecord(
  record: AvailabilityRecord | null | undefined,
): AvailabilityRow | null {
  if (!record?.netid) {
    return null;
  }

  const payload =
    record.data && typeof record.data === "object"
      ? record.data
      : {
          status: record.status ?? undefined,
          reason: record.reason ?? undefined,
          startDate: record.startDate ?? record.start_date ?? undefined,
          endDate: record.endDate ?? record.end_date ?? undefined,
          customReason: record.customReason ?? record.custom_reason ?? undefined,
        };

  return {
    id: String(record.id ?? record.netid),
    netid: String(record.netid),
    data: payload,
  };
}

export function normalizeAvailabilityRecords(records: AvailabilityRecord[] | null | undefined) {
  return (records ?? [])
    .map((record) => normalizeAvailabilityRecord(record))
    .filter((record): record is AvailabilityRow => Boolean(record));
}

export function getCurrentAvailabilitySummary(
  student: StudentRow,
  availabilityMap: Map<string, AvailabilityPayload>,
  academicDayMap?: Map<string, AcademicDayStatus>,
  now = new Date(),
) {
  const registrationNumber = getStudentRegistrationNumber(student.data);
  const availability =
    availabilityMap.get(registrationNumber) ?? availabilityMap.get(student.netid);

  const manualUnavailable =
    availability?.status === "not_available" &&
    isRangeActiveOnDate(availability, now);

  if (manualUnavailable) {
    return {
      status: "busy",
      label: "Not Available",
      reason:
        availability?.customReason?.trim() ||
        availability?.reason ||
        "Marked unavailable",
    };
  }

  if (hasClassRightNow(student.data, now, academicDayMap)) {
    return {
      status: "busy",
      label: "Busy",
      reason: "Currently in class",
    };
  }

  const manualAvailable =
    availability?.status === "available" &&
    isRangeActiveOnDate(availability, now);

  if (manualAvailable) {
    return {
      status: "available",
      label: "Available",
      reason:
        availability?.customReason?.trim() ||
        availability?.reason ||
        "Marked available",
    };
  }

  return {
    status: "available",
    label: "Available",
    reason: "Free now",
  };
}

export function getTodayStatusRows(
  students: StudentRow[],
  availabilityRows: AvailabilityRow[],
  academicDayMap?: Map<string, AcademicDayStatus>,
) {
  const availabilityMap = getAvailabilityPayloadMap(availabilityRows);

  return students
    .map((student) => {
      const summary = getCurrentAvailabilitySummary(
        student,
        availabilityMap,
        academicDayMap,
      );
      return {
        id: student.id,
        name: getStudentName(student.data),
        registrationNumber: getStudentRegistrationNumber(student.data),
        status: summary.label,
        tone: summary.status,
        reason: summary.reason,
      };
    })
    .sort((left, right) => {
      if (left.tone === right.tone) {
        return left.name.localeCompare(right.name);
      }

      return left.tone === "available" ? -1 : 1;
    });
}

export function getUpcomingAbsences(
  students: StudentRow[],
  availabilityRows: AvailabilityRow[],
  now = new Date(),
) {
  const today = now.toISOString().slice(0, 10);
  const studentMap = new Map(
    students.flatMap((student) => [
      [getStudentRegistrationNumber(student.data), getStudentName(student.data)],
      [student.netid, getStudentName(student.data)],
    ]),
  );

  return availabilityRows
    .filter((row) => {
      const payload = row.data;
      return (
        payload.status === "not_available" &&
        payload.endDate &&
        payload.endDate >= today
      );
    })
    .map((row) => ({
      id: row.id,
      dateLabel:
        row.data.startDate && row.data.endDate
          ? `${row.data.startDate} to ${row.data.endDate}`
          : "Active absence",
      title: studentMap.get(row.netid) ?? row.netid,
      subtitle:
        row.data.customReason?.trim() ||
        row.data.reason ||
        "Unavailable",
    }))
    .sort((left, right) => left.dateLabel.localeCompare(right.dateLabel));
}

export function buildWeeklyAvailabilityHeatmap(
  students: StudentRow[],
  availabilityRows: AvailabilityRow[],
  academicDayMap?: Map<string, AcademicDayStatus>,
  now = new Date(),
) {
  const availabilityMap = getAvailabilityPayloadMap(availabilityRows);
  const totalStudents = students.length || 1;

  const cells = AVAILABILITY_TIME_BANDS.map((band) => {
    const row: HeatmapTone[] = [];

    for (let dayOrder = 1; dayOrder <= 7; dayOrder += 1) {
      if (dayOrder > 5) {
        row.push("empty");
        continue;
      }

      let busyCount = 0;
      const slotDate = getWeekDateForDayOrder(dayOrder, now);

      for (const student of students) {
        const reg = getStudentRegistrationNumber(student.data);
        const manualAvailability = availabilityMap.get(reg);
        const manuallyUnavailable =
          manualAvailability?.status === "not_available" &&
          isRangeActiveOnDate(manualAvailability, slotDate);
        const academicDay = getAcademicDayStatus(
          student.data,
          academicDayMap,
          slotDate,
        );

        const hasClass =
          !academicDay.isHoliday && academicDay.dayOrder
            ? band.periods.some((period) =>
                hasClassInPeriod(student.data, academicDay.dayOrder as number, period),
              )
            : false;

        if (manuallyUnavailable || hasClass) {
          busyCount += 1;
        }
      }

      const freeRatio = (totalStudents - busyCount) / totalStudents;

      if (freeRatio >= 0.7) {
        row.push("free");
      } else if (freeRatio >= 0.45) {
        row.push("mixed");
      } else {
        row.push("busy");
      }
    }

    return row;
  });

  const availableCount = getTodayStatusRows(
    students,
    availabilityRows,
    academicDayMap,
  ).filter((row) => row.tone === "available").length;

  return {
    days: [...AVAILABILITY_DAY_LABELS],
    times: AVAILABILITY_TIME_BANDS.map((band) => band.label),
    cells,
    capacityPercent: Math.round((availableCount / totalStudents) * 100),
  };
}

export function getBandAvailabilityBreakdown(
  students: StudentRow[],
  availabilityRows: AvailabilityRow[],
  dayOrder: number,
  timeLabel: string,
  academicDayMap?: Map<string, AcademicDayStatus>,
  now = new Date(),
) {
  const band = AVAILABILITY_TIME_BANDS.find((entry) => entry.label === timeLabel);
  if (!band) {
    return [];
  }

  const availabilityMap = getAvailabilityPayloadMap(availabilityRows);
  const slotDate = getWeekDateForDayOrder(dayOrder, now);

  return students
    .map((student) => {
      const registrationNumber = getStudentRegistrationNumber(student.data);
      const availability = availabilityMap.get(registrationNumber);
      const manuallyUnavailable =
        availability?.status === "not_available" &&
        isRangeActiveOnDate(availability, slotDate);
      const academicDay = getAcademicDayStatus(
        student.data,
        academicDayMap,
        slotDate,
      );
      const effectiveDayOrder =
        !academicDay.isHoliday && academicDay.dayOrder ? academicDay.dayOrder : null;
      const hasClass = effectiveDayOrder
        ? band.periods.some((period) =>
            hasClassInPeriod(student.data, effectiveDayOrder, period),
          )
        : false;

      const busy = manuallyUnavailable || hasClass;

      return {
        id: student.id,
        name: getStudentName(student.data),
        registrationNumber,
        status: busy ? "Busy" : "Available",
        tone: busy ? "busy" : "available",
        reason: manuallyUnavailable
          ? availability?.customReason?.trim() || availability?.reason || "Marked unavailable"
          : hasClass
            ? "Class scheduled in this window"
            : "Free in this window",
      };
    })
    .sort((left, right) => {
      if (left.tone === right.tone) {
        return left.name.localeCompare(right.name);
      }

      return left.tone === "available" ? -1 : 1;
    });
}
