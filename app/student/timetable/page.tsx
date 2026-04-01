"use client";

import { useEffect, useState } from "react";

// ─── TIME PERIODS ───────────────────────────────────────────────────────────
const TIME_PERIODS: Record<number, { label: string; from: string; to: string }> = {
  1:  { label: "1",  from: "08:00", to: "08:50" },
  2:  { label: "2",  from: "08:50", to: "09:40" },
  3:  { label: "3",  from: "09:45", to: "10:35" },
  4:  { label: "4",  from: "10:40", to: "11:30" },
  5:  { label: "5",  from: "11:35", to: "12:25" },
  6:  { label: "6",  from: "12:30", to: "01:20" },
  7:  { label: "7",  from: "01:25", to: "02:15" },
  8:  { label: "8",  from: "02:20", to: "03:10" },
  9:  { label: "9",  from: "03:10", to: "04:00" },
  10: { label: "10", from: "04:00", to: "04:50" },
  11: { label: "11", from: "04:50", to: "05:30" },
  12: { label: "12", from: "05:30", to: "06:10" },
};

// ─── BATCH 1: Day Order → Hour → Slot ───────────────────────────────────────
const BATCH1_GRID: Record<number, Record<number, string>> = {
  1: { 1:"A",   2:"A/X",   3:"F/X",   4:"F",   5:"G",   6:"P6",  7:"P7",  8:"P8",  9:"P9",  10:"P10", 11:"L11", 12:"L12" },
  2: { 1:"P11", 2:"P12/X", 3:"P13/X", 4:"P14", 5:"P15", 6:"B",   7:"B",   8:"G",   9:"G",   10:"A",   11:"L21", 12:"L22" },
  3: { 1:"C",   2:"C/X",   3:"A/X",   4:"D",   5:"B",   6:"P26", 7:"P27", 8:"P28", 9:"P29", 10:"P30", 11:"L31", 12:"L32" },
  4: { 1:"P31", 2:"P32/X", 3:"P33/X", 4:"P34", 5:"P35", 6:"D",   7:"D",   8:"B",   9:"E",   10:"C",   11:"L41", 12:"L42" },
  5: { 1:"E",   2:"E/X",   3:"C/X",   4:"F",   5:"D",   6:"P46", 7:"P47", 8:"P48", 9:"P49", 10:"P50", 11:"L51", 12:"L52" },
};

// ─── BATCH 2: Day Order → Hour → Slot ───────────────────────────────────────
const BATCH2_GRID: Record<number, Record<number, string>> = {
  1: { 1:"P1",  2:"P2/X",  3:"P3/X",  4:"P4",  5:"P5",  6:"A",   7:"A",   8:"F",   9:"F",   10:"G",   11:"L11", 12:"L12" },
  2: { 1:"B",   2:"B/X",   3:"G/X",   4:"G",   5:"A",   6:"P16", 7:"P17", 8:"P18", 9:"P19", 10:"P20", 11:"L21", 12:"L22" },
  3: { 1:"P21", 2:"P22/X", 3:"P23/X", 4:"P24", 5:"P25", 6:"C",   7:"C",   8:"A",   9:"D",   10:"B",   11:"L31", 12:"L32" },
  4: { 1:"D",   2:"D/X",   3:"B/X",   4:"E",   5:"C",   6:"P36", 7:"P37", 8:"P38", 9:"P39", 10:"P40", 11:"L41", 12:"L42" },
  5: { 1:"P41", 2:"P42/X", 3:"P43/X", 4:"P44", 5:"P45", 6:"E",   7:"E",   8:"C",   9:"F",   10:"D",   11:"L51", 12:"L52" },
};

const DAY_NAMES = ["", "Day 1", "Day 2", "Day 3", "Day 4", "Day 5"];

// ─── SLOT MATCHING HELPERS ───────────────────────────────────────────────────
// Normalise a grid cell like "P41", "A/X", "L51" → base slot token
function normaliseCell(cell: string): string {
  return cell.replace("/X", "").trim();
}

// Does a course slot string match a grid cell?
function slotMatchesCell(courseSlot: string, cell: string): boolean {
  const base = normaliseCell(cell);
  // Theory slots: exact single letter match (A, B, C, D, E, F, G)
  if (courseSlot === base) return true;
  // Lab slots like "P41-P42-" → check if base is P41 or P42
  if (courseSlot.includes("-")) {
    const parts = courseSlot.split("-").filter(Boolean);
    if (parts.includes(base)) return true;
  }
  // L slots like "L51-L52-"
  if (courseSlot.startsWith("L")) {
    const parts = courseSlot.split("-").filter(Boolean);
    if (parts.includes(base)) return true;
  }
  return false;
}

export default function TimetablePage() {
  const [data, setData] = useState<any>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [activeDay, setActiveDay] = useState(1);

  useEffect(() => {
    const stored = localStorage.getItem("studentData");
    if (stored) {
      setData(JSON.parse(stored));
    }
  }, []);

  if (!data) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-400 text-sm animate-pulse">Loading timetable...</div>
      </div>
    );
  }

  const timetable = data?.timetable;
  const courses: any[] = timetable?.courses || [];

  // Determine batch from department string
  const dept: string = timetable?.student_info?.department || "";
  const batch = dept.toLowerCase().includes("n2") || dept.toLowerCase().includes("batch 2") ? 2 : 1;
  const GRID = batch === 2 ? BATCH2_GRID : BATCH1_GRID;

  // ─── Build schedule for a given day order ─────────────────────────────────
  const buildDaySchedule = (dayOrder: number) => {
    const hourMap = GRID[dayOrder] || {};
    return Object.entries(hourMap).map(([hourStr, cell]) => {
      const hour = parseInt(hourStr);
      const period = TIME_PERIODS[hour];
      const base = normaliseCell(cell);

      // Skip duplicate hours for multi-hour theory slots (same slot letter shown twice)
      // and L-slots shown in hour 11 & 12 (treat as a block)
      const matchedCourse = courses.find((c) => slotMatchesCell(c.slot, cell));

      return {
        hour,
        cell,
        base,
        period,
        course: matchedCourse || null,
        isLab: base.startsWith("P") && base.length > 1,
        isLSlot: base.startsWith("L"),
      };
    });
  };

  // Collapse consecutive identical-course slots into blocks
  const collapseBlocks = (schedule: ReturnType<typeof buildDaySchedule>) => {
    const blocks: (typeof schedule[0] & { span: number })[] = [];
    schedule.forEach((slot) => {
      const last = blocks[blocks.length - 1];
      const sameKey = slot.course
        ? last?.course?.course_code === slot.course.course_code
        : !slot.course && last?.course === null && last?.base === slot.base;

      if (last && sameKey) {
        last.span += 1;
      } else {
        blocks.push({ ...slot, span: 1 });
      }
    });
    return blocks;
  };

  const getBadgeStyle = (type: string) => {
    const t = type?.toLowerCase() || "";
    if (t.includes("lab") || t.includes("practical")) return "bg-neutral-100 text-neutral-800";
    return "bg-green-100 text-green-700";
  };

  const getAttendance = (courseCode: string, type: string) => {
    const key = `${courseCode}Regular${type}`;
    return data?.attendance?.attendance?.courses?.[key];
  };

  const attendanceBadge = (pct: number) => {
    if (pct >= 90) return "text-green-600";
    if (pct >= 75) return "text-neutral-500";
    return "text-red-500";
  };

  const daySchedule = collapseBlocks(buildDaySchedule(activeDay));

  return (
    <div className="space-y-5 px-2 sm:px-4 lg:px-0">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Weekly Schedule</h1>
          <p className="text-xs text-gray-400 mt-0.5">
            Batch {batch} &bull; {timetable?.student_info?.department?.split("(")[0]?.trim()}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setWeekOffset((p) => p - 1)}
            className="px-3 py-1.5 bg-gray-100 rounded-lg text-sm hover:bg-gray-200 transition"
          >
            ← Prev
          </button>
          <button
            onClick={() => setWeekOffset(0)}
            className="px-3 py-1.5 bg-neutral-800 text-white rounded-lg text-sm shadow hover:bg-neutral-900 transition"
          >
            Today
          </button>
          <button
            onClick={() => setWeekOffset((p) => p + 1)}
            className="px-3 py-1.5 bg-gray-100 rounded-lg text-sm hover:bg-gray-200 transition"
          >
            Next →
          </button>
        </div>
      </div>

      {/* ── Day Selector ── */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
        {[1, 2, 3, 4, 5].map((d) => (
          <button
            key={d}
            onClick={() => setActiveDay(d)}
            className={`flex-shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition ${
              activeDay === d
                ? "bg-neutral-800 text-white shadow"
                : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            {DAY_NAMES[d]}
          </button>
        ))}
      </div>

      {/* ── Timeline for Active Day ── */}
      <div className="space-y-2">
        {daySchedule.map((slot, idx) => {
          const isFree = !slot.course;
          const att = slot.course
            ? getAttendance(slot.course.course_code, slot.course.course_type)
            : null;

          return (
            <div key={idx} className="flex gap-3 items-stretch">
              {/* Time column */}
              <div className="flex-shrink-0 w-20 sm:w-24 flex flex-col justify-center items-end">
                <span className="text-xs font-semibold text-gray-500">{slot.period.from}</span>
                {slot.span > 1 && (
                  <span className="text-xs text-gray-300">{TIME_PERIODS[slot.hour + slot.span - 1]?.to}</span>
                )}
                {slot.span === 1 && (
                  <span className="text-xs text-gray-300">{slot.period.to}</span>
                )}
              </div>

              {/* Line + dot */}
              <div className="flex flex-col items-center">
                <div className={`w-3 h-3 rounded-full mt-1 flex-shrink-0 ${isFree ? "bg-gray-200" : slot.isLab || slot.isLSlot ? "bg-neutral-400" : "bg-neutral-600"}`} />
                {idx < daySchedule.length - 1 && (
                  <div className="w-0.5 flex-1 bg-gray-100 mt-1" />
                )}
              </div>

              {/* Card */}
              <div
                className={`flex-1 mb-2 rounded-2xl p-3 sm:p-4 border transition ${
                  isFree
                    ? "bg-gray-50 border-gray-100 border-dashed"
                    : slot.isLab || slot.isLSlot
                    ? "bg-white border-l-4 border-neutral-400 border-t-0 border-r-0 border-b-0 shadow-sm"
                    : "bg-white border-l-4 border-neutral-600 border-t-0 border-r-0 border-b-0 shadow-sm"
                }`}
              >
                {isFree ? (
                  <div className="flex items-center gap-2">
                    <span className="text-gray-300 text-lg">○</span>
                    <div>
                      <p className="text-sm text-gray-400 font-medium">Free Slot</p>
                      <p className="text-xs text-gray-300">
                        {slot.period.from} – {slot.period.to}
                        {slot.span > 1 ? ` (${slot.span} hrs)` : ""}
                        &nbsp;&bull;&nbsp;Slot {slot.base}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="text-xs text-gray-400 font-mono">{slot.base}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getBadgeStyle(slot.course.course_type)}`}>
                          {slot.course.course_type}
                        </span>
                        {slot.span > 1 && (
                          <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">
                            {slot.span} hrs
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-gray-800 leading-snug truncate pr-2">
                        {slot.course.course_title}
                      </h3>
                      <div className="flex flex-wrap gap-x-3 mt-1">
                        <p className="text-xs text-gray-500">
                          📍 {slot.course.room_no || "No Room"}
                        </p>
                        <p className="text-xs text-gray-400 truncate max-w-xs">
                          {slot.course.faculty_name}
                        </p>
                      </div>
                    </div>

                    {att && (
                      <div className="flex-shrink-0 text-right">
                        <p className={`text-sm font-bold ${attendanceBadge(att.attendance_percentage)}`}>
                          {att.attendance_percentage.toFixed(1)}%
                        </p>
                        <p className="text-xs text-gray-400">
                          {att.hours_conducted - att.hours_absent}/{att.hours_conducted} hrs
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Summary Row ── */}
      {/* <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
        {[
          {
            label: "Day Classes",
            value: daySchedule.filter((s) => s.course).length,
            color: "text-neutral-600",
          },
          {
            label: "Free Slots",
            value: daySchedule.filter((s) => !s.course).length,
            color: "text-gray-400",
          },
          {
            label: "Overall Attendance",
            value: `${data?.attendance?.attendance?.overall_attendance?.toFixed(1)}%`,
            color:
              (data?.attendance?.attendance?.overall_attendance || 0) >= 75
                ? "text-green-600"
                : "text-red-500",
          },
          {
            label: "Total Credits",
            value: timetable?.total_credits,
            color: "text-neutral-600",
          },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
            <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div> */}

      {/* ── All Courses Attendance ── */}
      {/* <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
        <h2 className="text-sm font-semibold text-gray-800 mb-4">Attendance Overview</h2>
        <div className="space-y-3">
          {courses.map((course, i) => {
            const att = getAttendance(course.course_code, course.course_type);
            if (!att) return null;
            const pct = att.attendance_percentage;
            return (
              <div key={i} className="space-y-1">
                <div className="flex justify-between items-center gap-2">
                  <p className="text-xs text-gray-700 font-medium truncate flex-1 pr-2">
                    {course.course_title}
                  </p>
                  <span className={`text-xs font-bold flex-shrink-0 ${attendanceBadge(pct)}`}>
                    {pct.toFixed(1)}%
                  </span>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      pct >= 90 ? "bg-green-400" : pct >= 75 ? "bg-neutral-400" : "bg-red-400"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div> */}
    </div>
  );
}
