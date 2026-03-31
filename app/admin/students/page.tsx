/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  extractAcademicDayStatusRows,
  getAcademicDayStatus,
  type AcademicDayStatus,
} from "@/lib/academic-calendar";
import { supabase } from "@/lib/supabase";

// ─── Types ────────────────────────────────────────────────────────────────────
type AvailStatus = "available" | "not_available";
type DomainFilter = "all" | "Technical" | "HR" | "Marketing";

interface StudentRow {
  id: string;
  netid: string;
  data: any;
  avail: AvailStatus;
  availReason?: string;
  availEnd?: string;
}

// ─── SRM Timetable Grid ───────────────────────────────────────────────────────
// 12 periods with their time ranges
const PERIODS = [
  { period: 1,  start: "08:00", end: "08:50" },
  { period: 2,  start: "08:50", end: "09:40" },
  { period: 3,  start: "09:45", end: "10:35" },
  { period: 4,  start: "10:40", end: "11:30" },
  { period: 5,  start: "11:35", end: "12:25" },
  { period: 6,  start: "12:30", end: "13:20" },
  { period: 7,  start: "13:25", end: "14:15" },
  { period: 8,  start: "14:20", end: "15:10" },
  { period: 9,  start: "15:10", end: "16:00" },
  { period: 10, start: "16:00", end: "16:50" },
  { period: 11, start: "16:50", end: "17:30" },
  { period: 12, start: "17:30", end: "18:10" },
];

// Batch 1 slot grid — [dayOrder][period] = slot
const BATCH1_GRID: Record<number, Record<number, string>> = {
  1: { 1:"A", 2:"A", 3:"F", 4:"F", 5:"G", 6:"P6",  7:"P7",  8:"P8",  9:"P9",  10:"P10", 11:"L11", 12:"L12" },
  2: { 1:"P11",2:"P12",3:"P13",4:"P14",5:"P15",6:"B",7:"B",8:"G",9:"G",10:"A",11:"L21",12:"L22" },
  3: { 1:"C", 2:"C", 3:"A", 4:"D", 5:"B", 6:"P26", 7:"P27", 8:"P28", 9:"P29", 10:"P30", 11:"L31", 12:"L32" },
  4: { 1:"P31",2:"P32",3:"P33",4:"P34",5:"P35",6:"D",7:"D",8:"B",9:"E",10:"C",11:"L41",12:"L42" },
  5: { 1:"E", 2:"E", 3:"C", 4:"F", 5:"D", 6:"P46", 7:"P47", 8:"P48", 9:"P49", 10:"P50", 11:"L51", 12:"L52" },
};

// Batch 2 slot grid — [dayOrder][period] = slot
const BATCH2_GRID: Record<number, Record<number, string>> = {
  1: { 1:"P1", 2:"P2", 3:"P3", 4:"P4", 5:"P5", 6:"A",  7:"A",  8:"F",  9:"F",  10:"G",  11:"L11", 12:"L12" },
  2: { 1:"B", 2:"B",  3:"G",  4:"G",  5:"A",  6:"P16", 7:"P17", 8:"P18", 9:"P19", 10:"P20", 11:"L21", 12:"L22" },
  3: { 1:"P21",2:"P22",3:"P23",4:"P24",5:"P25",6:"C",7:"C",8:"A",9:"D",10:"B",11:"L31",12:"L32" },
  4: { 1:"D", 2:"D",  3:"B",  4:"E",  5:"C",  6:"P36", 7:"P37", 8:"P38", 9:"P39", 10:"P40", 11:"L41", 12:"L42" },
  5: { 1:"P41",2:"P42",3:"P43",4:"P44",5:"P45",6:"E",7:"E",8:"C",9:"F",10:"D",11:"L51",12:"L52" },
};

// Get active slot for a student right now
function getActiveSlot(dayOrder: number, batch: string): string | null {
  const now = new Date();
  const hh = now.getHours();
  const mm = now.getMinutes();
  const currentMins = hh * 60 + mm;

  const grid = batch === "1" ? BATCH1_GRID : BATCH2_GRID;
  const dayGrid = grid[dayOrder];
  if (!dayGrid) return null;

  for (const p of PERIODS) {
    const [sh, sm] = p.start.split(":").map(Number);
    const [eh, em] = p.end.split(":").map(Number);
    const startMins = sh * 60 + sm;
    const endMins = eh * 60 + em;
    if (currentMins >= startMins && currentMins < endMins) {
      return dayGrid[p.period] ?? null;
    }
  }
  return null;
}

// Normalize a course slot to match the grid notation
function normalizeSlot(slot: string): string {
  return slot.replace(/\s+/g, "").toUpperCase();
}

// Check if student has class right now
function computeAvailability(
  studentData: any,
  academicDayMap?: Map<string, AcademicDayStatus>,
): AvailStatus {
  try {
    const academicDay = getAcademicDayStatus(studentData, academicDayMap, new Date());
    const dayOrder = academicDay.isHoliday ? null : academicDay.dayOrder;
    const batch = studentData?.timetable?.student_info?.batch ?? "1";
    const courses: any[] = studentData?.timetable?.courses ?? [];

    if (!dayOrder || courses.length === 0) return "available";

    const activeSlot = getActiveSlot(Number(dayOrder), String(batch));
    if (!activeSlot) return "available"; // outside class hours

    // Check if any enrolled course matches the active slot
    const hasClass = courses.some((c: any) => {
      const raw = normalizeSlot(c.slot ?? "");
      const active = normalizeSlot(activeSlot);
      // Handle compound slots like L51-L52- or P21-P22-
      return raw === active || raw.startsWith(active) || active.startsWith(raw.replace(/-+$/, ""));
    });

    return hasClass ? "not_available" : "available";
  } catch {
    return "available";
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function dig(obj: any, path: string, fallback: any = "") {
  return path.split(".").reduce((o, k) => (o != null ? o[k] : undefined), obj) ?? fallback;
}

function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

const GRAD = [
  "linear-gradient(135deg,#285b6c 0%,#49a6d9 100%)",
  "linear-gradient(135deg,#27BD66 0%,#8CD8A6 100%)",
  "linear-gradient(135deg,#136035 0%,#5ECA86 100%)",
  "linear-gradient(135deg,#1e5c6e 0%,#3a8fa8 100%)",
  "linear-gradient(135deg,#173f4e 0%,#285b6c 100%)",
  "linear-gradient(135deg,#1a6b45 0%,#2d9e6b 100%)",
  "linear-gradient(135deg,#0e4d6e 0%,#2980b9 100%)",
];
function avatarGrad(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return GRAD[Math.abs(h) % GRAD.length];
}

const DEPT_STYLE: Record<string, { bg: string; text: string; dot: string }> = {
  "Computer Science":       { bg: "rgba(40,91,108,0.10)",  text: "#1e5c6e", dot: "#285b6c" },
  "Information Technology": { bg: "rgba(39,189,102,0.10)", text: "#1D7942", dot: "#27BD66" },
  "Data Science":           { bg: "rgba(73,166,217,0.12)", text: "#1a5c72", dot: "#49a6d9" },
  "Cyber Security":         { bg: "rgba(208,0,38,0.10)",   text: "#A8001E", dot: "#D00026" },
  "Software Engineering":   { bg: "rgba(40,91,108,0.08)",  text: "#285b6c", dot: "#3a8fa8" },
  "Electronics":            { bg: "rgba(73,166,217,0.12)", text: "#1a5c72", dot: "#49a6d9" },
};
function deptStyle(dept: string) {
  for (const k of Object.keys(DEPT_STYLE)) {
    if (dept?.toLowerCase().includes(k.toLowerCase().split(" ")[0])) return DEPT_STYLE[k];
  }
  return { bg: "rgba(40,91,108,0.08)", text: "#285b6c", dot: "#49a6d9" };
}

const s2 = (v: any): string =>
  v && typeof v === "object" ? (v.name || JSON.stringify(v)) : String(v || "—");

// ─── CSS ──────────────────────────────────────────────────────────────────────
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Lexend:wght@300;400;500;600;700;800&display=swap');
  * { box-sizing: border-box; }
  .ib-page { font-family: 'Lexend', sans-serif; }

  @keyframes ibFadeUp {
    from { opacity:0; transform:translateY(16px); }
    to   { opacity:1; transform:translateY(0); }
  }
  @keyframes ibModalIn {
    from { opacity:0; transform:scale(0.94) translateY(20px); }
    to   { opacity:1; transform:scale(1) translateY(0); }
  }
  @keyframes ibBackdropIn {
    from { opacity:0; }
    to   { opacity:1; }
  }
  @keyframes ibRowIn {
    from { opacity:0; transform:translateX(-10px); }
    to   { opacity:1; transform:translateX(0); }
  }
  @keyframes ibShimmer {
    0%   { background-position:-400px 0; }
    100% { background-position:400px 0; }
  }
  @keyframes ibPulse {
    0%,100% { box-shadow:0 0 0 0 rgba(39,189,102,0.4); }
    50%      { box-shadow:0 0 0 5px rgba(39,189,102,0); }
  }

  .ib-stat-card {
    position: relative;
    overflow: hidden;
    transition: transform 0.2s ease, box-shadow 0.2s ease;
  }
  .ib-stat-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 18px 44px rgba(21,67,91,0.18) !important;
  }

  .ib-row { transition: background 0.12s, transform 0.12s; cursor: pointer; }
  .ib-row:hover {
    background: rgba(40,91,108,0.04) !important;
    transform: translateX(2px);
  }
  .ib-row:hover .ib-row-accent { opacity:1; transform:scaleY(1); }
  .ib-row-accent {
    position: absolute;
    left:0; top:12%; height:76%;
    width: 3px;
    border-radius: 0 3px 3px 0;
    background: linear-gradient(180deg,#285b6c,#49a6d9);
    opacity: 0;
    transform: scaleY(0.4);
    transition: opacity 0.12s, transform 0.12s;
  }

  .ib-pulse-dot { animation: ibPulse 2s infinite; border-radius:50%; }

  .ib-filter-btn { transition: all 0.12s; }
  .ib-filter-btn:hover { transform: translateX(2px); }

  .ib-modal-backdrop { animation: ibBackdropIn 0.18s ease forwards; }
  .ib-modal-card { animation: ibModalIn 0.26s cubic-bezier(0.34,1.4,0.64,1) forwards; }

  .ib-close-btn { transition: transform 0.18s, background 0.18s; }
  .ib-close-btn:hover {
    transform: rotate(90deg) scale(1.1);
    background: rgba(208,0,38,0.1) !important;
  }

  /* ── Responsive ── */
  @media (max-width: 1024px) {
    .ib-layout { flex-direction: column !important; }
    .ib-sidebar { width: 100% !important; position: static !important; flex-direction: row !important; flex-wrap: wrap !important; gap: 16px !important; }
    .ib-sidebar-section { flex: 1; min-width: 180px; }
    .ib-stats-grid { grid-template-columns: 1fr 1fr 1fr !important; }
  }
  @media (max-width: 768px) {
    .ib-stats-grid { grid-template-columns: 1fr 1fr !important; }
    .ib-hide-mobile { display: none !important; }
    .ib-toolbar { flex-direction: column !important; align-items: flex-start !important; gap: 10px !important; }
    .ib-search-wrap { width: 100% !important; }
    .ib-search-input { width: 100% !important; min-width: unset !important; }
    .ib-modal-card { width: calc(100vw - 16px) !important; max-height: 94vh !important; overflow-y: auto; margin: auto !important; }
    .ib-modal-backdrop { align-items: flex-end !important; padding: 8px !important; }
  }
  @media (max-width: 480px) {
    .ib-stats-grid { grid-template-columns: 1fr !important; }
    .ib-stat-card { padding: 14px 16px !important; }
    .ib-table-wrap table { min-width: 420px; }
    .ib-sidebar { padding: 14px !important; }
    .ib-info-grid { grid-template-columns: 1fr !important; }
  }
`;

// ─── Skeleton ────────────────────────────────────────────────────────────────
function SkeletonRow() {
  return (
    <tr>
      {[44, 140, 110, 140, 80].map((w, i) => (
        <td key={i} style={{ padding: "16px 20px" }}>
          <div style={{
            height: 13, width: w, borderRadius: 6,
            background: "linear-gradient(90deg,#e8edf0 25%,#f3f7f9 50%,#e8edf0 75%)",
            backgroundSize: "400px 100%",
            animation: "ibShimmer 1.4s infinite linear",
          }} />
        </td>
      ))}
    </tr>
  );
}

// ─── Profile Modal ────────────────────────────────────────────────────────────
function ProfileModal({ student, onClose }: { student: StudentRow; onClose: () => void }) {
  const d = student.data;
  const name     = s2(dig(d, "timetable.student_info.name") || dig(d, "attendance.student_info.name") || student.netid);
  const dept     = s2(dig(d, "timetable.student_info.department") || dig(d, "attendance.student_info.department"));
  const program  = s2(dig(d, "timetable.student_info.program") || dig(d, "attendance.student_info.program"));
  const semester = s2(dig(d, "timetable.student_info.semester") || dig(d, "attendance.student_info.semester"));
  const regNo    = s2(dig(d, "timetable.student_info.registration_number") || dig(d, "attendance.student_info.registration_number"));
  const mobile   = s2(dig(d, "timetable.student_info.mobile"));
  const batch    = s2(dig(d, "timetable.student_info.batch"));
  const spec     = s2(dig(d, "attendance.student_info.specialization"));
  const credits  = s2(dig(d, "timetable.total_credits"));

  // Faculty Advisor info — now supports object form
  const faRaw    = dig(d, "timetable.advisors.faculty_advisor");
  const faName   = s2(faRaw?.name || faRaw || "—");
  const faEmail  = s2(faRaw?.email || "—");
  const faPhone  = s2(faRaw?.phone || "—");

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const infoFields = [
    { label: "Department",    value: dept },
    { label: "Program",       value: program },
    { label: "Semester",      value: semester !== "—" ? `Sem ${semester}` : "—" },
    { label: "Batch",         value: batch },
    { label: "Specialization",value: spec },
    { label: "Mobile",        value: mobile },
    
  ];

  return (
    <div
      className="ib-modal-backdrop"
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, zIndex: 1000,
        background: "rgba(15,40,52,0.6)",
        backdropFilter: "blur(8px)",
        display: "flex", alignItems: "center", justifyContent: "flex-end",
        padding: 20,
      }}
    >
      <div
        className="ib-modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 480, maxHeight: "92vh", overflowY: "auto",
          background: "#fff", borderRadius: 24,
          boxShadow: "0 32px 80px rgba(15,40,52,0.24)",
          fontFamily: "'Lexend', sans-serif",
        }}
      >
        {/* Header */}
        <div style={{
          background: "linear-gradient(135deg,#173f4e 0%,#285b6c 100%)",
          padding: "26px 26px 22px",
          borderRadius: "24px 24px 0 0",
          position: "relative",
        }}>
          <button
            onClick={onClose}
            className="ib-close-btn"
            style={{
              position: "absolute", top: 14, right: 14,
              width: 34, height: 34, borderRadius: "50%",
              border: "none", background: "rgba(255,255,255,0.12)",
              color: "#fff", fontSize: 18, fontWeight: 600,
              display: "flex", alignItems: "center", justifyContent: "center",
              cursor: "pointer",
            }}
          >×</button>

          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{
              width: 60, height: 60, borderRadius: "50%",
              background: avatarGrad(name),
              display: "flex", alignItems: "center", justifyContent: "center",
              color: "#fff", fontSize: 20, fontWeight: 700,
              border: "2.5px solid rgba(255,255,255,0.25)",
              flexShrink: 0,
            }}>
              {initials(name)}
            </div>
            <div>
              <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#fff" }}>{name}</p>
              <p style={{ margin: "3px 0 0", fontSize: 11, color: "rgba(255,255,255,0.6)", letterSpacing: "0.04em" }}>{regNo}</p>
              <span style={{
                display: "inline-flex", alignItems: "center", gap: 5,
                marginTop: 7, padding: "3px 10px", borderRadius: 999,
                background: student.avail === "available" ? "rgba(39,189,102,0.22)" : "rgba(255,255,255,0.1)",
                color: student.avail === "available" ? "#8CD8A6" : "rgba(255,255,255,0.55)",
                fontSize: 11, fontWeight: 600,
              }}>
                <span
                  className={student.avail === "available" ? "ib-pulse-dot" : ""}
                  style={{
                    width: 6, height: 6, borderRadius: "50%",
                    background: student.avail === "available" ? "#27BD66" : "#6B7280",
                  }}
                />
                {student.avail === "available" ? "Available Now" : "In Class"}
              </span>
            </div>
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: "22px 26px", display: "flex", flexDirection: "column", gap: 18 }}>

          {/* Info grid */}
          <div className="ib-info-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {infoFields.map(({ label, value }) => (
              <div key={label} style={{
                background: "#f7fafb", borderRadius: 12,
                padding: "11px 13px", border: "1px solid #e4edf1",
              }}>
                <p style={{ margin: 0, fontSize: 9, fontWeight: 700, color: "#94aab5", textTransform: "uppercase", letterSpacing: "0.13em" }}>{label}</p>
                <p style={{ margin: "3px 0 0", fontSize: 13, fontWeight: 600, color: "#17313f" }}>{value}</p>
              </div>
            ))}
          </div>

          {/* Faculty Advisor card */}
          {faName !== "—" && (
            <div style={{
              background: "rgba(40,91,108,0.05)", borderRadius: 14,
              padding: "14px 16px", border: "1px solid rgba(40,91,108,0.12)",
            }}>
              <p style={{ margin: "0 0 10px", fontSize: 9, fontWeight: 700, color: "#285b6c", textTransform: "uppercase", letterSpacing: "0.13em" }}>Faculty Advisor</p>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                <div style={{
                  width: 38, height: 38, borderRadius: "50%",
                  background: "linear-gradient(135deg,#285b6c,#49a6d9)",
                  display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                }}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M8 7a3 3 0 100-6 3 3 0 000 6zm-5 8a5 5 0 0110 0H3z" fill="white" fillOpacity=".9"/>
                  </svg>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#17313f" }}>{faName}</p>
                  {faEmail !== "—" && (
                    <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 5 }}>
                      <svg width="11" height="11" viewBox="0 0 14 14" fill="none">
                        <rect x="1" y="3" width="12" height="8" rx="1.5" stroke="#94aab5" strokeWidth="1.2"/>
                        <path d="M1 4l6 4 6-4" stroke="#94aab5" strokeWidth="1.2"/>
                      </svg>
                      <span style={{ fontSize: 11, color: "#285b6c", fontWeight: 500, wordBreak: "break-all" }}>{faEmail}</span>
                    </div>
                  )}
                  {faPhone !== "—" && (
                    <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 4 }}>
                      <svg width="11" height="11" viewBox="0 0 14 14" fill="none">
                        <path d="M3 1h2.5l1 2.5-1.5 1a7 7 0 003.5 3.5l1-1.5 2.5 1V10a1.5 1.5 0 01-1.5 1.5A10.5 10.5 0 011.5 2.5 1.5 1.5 0 013 1z" stroke="#94aab5" strokeWidth="1.1" fill="none"/>
                      </svg>
                      <span style={{ fontSize: 11, color: "#285b6c", fontWeight: 500 }}>{faPhone}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Unavailability reason */}
          {student.availReason && (
            <div style={{ background: "rgba(208,0,38,0.04)", border: "1px solid rgba(208,0,38,0.12)", borderRadius: 11, padding: "11px 14px" }}>
              <p style={{ margin: 0, fontSize: 9, fontWeight: 700, color: "#A8001E", textTransform: "uppercase", letterSpacing: "0.13em" }}>Unavailability Reason</p>
              <p style={{ margin: "4px 0 0", fontSize: 13, color: "#17313f" }}>{student.availReason}</p>
              {student.availEnd && <p style={{ margin: "3px 0 0", fontSize: 11, color: "#94aab5" }}>Until: {student.availEnd}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AdminStudentsPage() {
  const [students, setStudents]       = useState<StudentRow[]>([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState<string | null>(null);
  const [search, setSearch]           = useState("");
  const [avFilter, setAvFilter]       = useState<"all" | "available" | "not_available">("all");
  const [domainFilter, setDomainFilter] = useState<DomainFilter>("all");
  const [page, setPage]               = useState(1);
  const [selected, setSelected]       = useState<StudentRow | null>(null);
  const [exportPulse, setExportPulse] = useState(false);

  const PER_PAGE = 8;

  // ── Fetch ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const { data: studs, error: sErr } = await supabase
          .from("students")
          .select("id, netid, data");
        if (sErr) throw sErr;
        const effectiveAcademicDayMap = new Map(
          ((studs ?? []) as Array<{ data: any }>)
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
        );

        const rows: StudentRow[] = (studs ?? []).map((s) => {
          // Compute real-time availability from timetable
          const timetableAvail = computeAvailability(s.data, effectiveAcademicDayMap);
          return {
            id: s.id,
            netid: s.netid,
            data: s.data,
            avail: timetableAvail,
          };
        });
        setStudents(rows);
      } catch (e: any) {
        setError(e?.message ?? "Failed to load students");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  // ── Derived helpers ────────────────────────────────────────────────────────
  const getName    = useCallback((s: StudentRow) => s2(dig(s.data, "timetable.student_info.name") || dig(s.data, "attendance.student_info.name") || s.netid), []);
  const getDept    = useCallback((s: StudentRow) => s2(dig(s.data, "timetable.student_info.department") || dig(s.data, "attendance.student_info.department") || "—"), []);
  const getProgram = useCallback((s: StudentRow) => s2(dig(s.data, "timetable.student_info.program") || dig(s.data, "attendance.student_info.program") || "—"), []);
  const getSem     = useCallback((s: StudentRow) => s2(dig(s.data, "timetable.student_info.semester") || dig(s.data, "attendance.student_info.semester") || "—"), []);
  const getRegNo   = useCallback((s: StudentRow) => s2(dig(s.data, "timetable.student_info.registration_number") || dig(s.data, "attendance.student_info.registration_number") || "—"), []);

  // Domain → all mapped to Technical for now, HR/Marketing reserved
  const getDomain = useCallback((_s: StudentRow): DomainFilter => "Technical", []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return students.filter((s) => {
      const matchQ = !q || [getName(s), getDept(s), getProgram(s), getRegNo(s), s.netid]
        .some((v) => v.toLowerCase().includes(q));
      const matchA = avFilter === "all" || s.avail === avFilter;
      const matchD = domainFilter === "all" || getDomain(s) === domainFilter;
      return matchQ && matchA && matchD;
    });
  }, [students, search, avFilter, domainFilter, getName, getDept, getProgram, getRegNo, getDomain]);

  const totalPages  = Math.ceil(filtered.length / PER_PAGE);
  const paginated   = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const availCount  = students.filter((s) => s.avail === "available").length;
  const freeSlotsNow = availCount; // students free right now based on timetable

  const handleExport = () => {
    setExportPulse(true);
    setTimeout(() => setExportPulse(false), 600);
    const rows = filtered.map((s) => [getName(s), getRegNo(s), getDept(s), getProgram(s), getSem(s), s.avail]);
    const csv = [["Name", "Reg No", "Department", "Program", "Semester", "Status"], ...rows]
      .map((r) => r.join(",")).join("\n");
    const a = Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })),
      download: "icebrkr_students.csv",
    });
    a.click();
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <>
      <style>{CSS}</style>

      <div className="ib-page" style={{ display: "flex", flexDirection: "column", gap: 18 }}>

        {/* ── Stat Cards ──────────────────────────────────────────────── */}
        <div
          className="ib-stats-grid"
          style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 14 }}
        >
          {[
            {
              label: "Total Students", value: loading ? "…" : students.length,
              sub: "Registered on platform",
              bg: "linear-gradient(135deg,#1e5c6e 0%,#3a8fa8 100%)",
              accent: "#285b6c",
              icon: (
                <svg width="20" height="20" viewBox="0 0 22 22" fill="none">
                  <path d="M11 10a4 4 0 100-8 4 4 0 000 8zm-7 10a7 7 0 0114 0H4z" fill="rgba(255,255,255,0.9)"/>
                </svg>
              ),
            },
            {
              label: "Available Students", value: loading ? "…" : availCount,
              sub: "Free right now",
              bg: "linear-gradient(135deg,#1a6b45 0%,#2d9e6b 100%)",
              accent: "#1a6b45",
              icon: (
                <svg width="20" height="20" viewBox="0 0 22 22" fill="none">
                  <circle cx="11" cy="11" r="9" stroke="rgba(255,255,255,0.9)" strokeWidth="1.5"/>
                  <path d="M7 11l3 3 5-5" stroke="rgba(255,255,255,0.9)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              ),
            },
            {
              label: "Slots Free Now", value: loading ? "…" : freeSlotsNow,
              sub: "No class this period",
              bg: "linear-gradient(135deg,#173f4e 0%,#285b6c 100%)",
              accent: "#173f4e",
              icon: (
                <svg width="20" height="20" viewBox="0 0 22 22" fill="none">
                  <circle cx="11" cy="11" r="9" stroke="rgba(255,255,255,0.9)" strokeWidth="1.5"/>
                  <path d="M11 7v4l2.5 2.5" stroke="rgba(255,255,255,0.9)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              ),
            },
          ].map((stat, i) => (
            <div
              key={stat.label}
              className="ib-stat-card"
              style={{
                background: stat.bg,
                borderRadius: 18,
                padding: "18px 20px",
                display: "flex", alignItems: "center", gap: 14,
                boxShadow: `0 10px 28px ${stat.accent}44`,
                animation: `ibFadeUp 0.35s ${i * 0.07}s both ease`,
              }}
            >
              <div style={{
                width: 44, height: 44, borderRadius: 12,
                background: "rgba(255,255,255,0.13)",
                display: "flex", alignItems: "center", justifyContent: "center",
                flexShrink: 0,
              }}>
                {stat.icon}
              </div>
              <div style={{ minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 9, fontWeight: 700, color: "rgba(255,255,255,0.65)", textTransform: "uppercase", letterSpacing: "0.14em" }}>{stat.label}</p>
                <p style={{ margin: "2px 0 0", fontSize: 26, fontWeight: 800, color: "#fff", letterSpacing: "-0.04em", lineHeight: 1 }}>{stat.value}</p>
                <p style={{ margin: "3px 0 0", fontSize: 10, color: "rgba(255,255,255,0.55)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{stat.sub}</p>
              </div>
            </div>
          ))}
        </div>

        {/* ── Layout ──────────────────────────────────────────────────── */}
        <div className="ib-layout" style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>

          {/* ── Sidebar ─────────────────────────────────────────────── */}
          <div
            className="ib-sidebar"
            style={{
              width: 230, flexShrink: 0,
              background: "#fff",
              borderRadius: 20, padding: 18,
              border: "1px solid #e4edf1",
              boxShadow: "0 8px 28px rgba(21,67,91,0.07)",
              position: "sticky", top: 20,
              animation: "ibFadeUp 0.35s 0.1s both ease",
              display: "flex", flexDirection: "column", gap: 0,
            }}
          >
            {/* Header */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <p style={{ margin: 0, fontSize: 10, fontWeight: 800, color: "#17313f", textTransform: "uppercase", letterSpacing: "0.16em" }}>Filters</p>
              {(avFilter !== "all" || domainFilter !== "all") && (
                <button
                  onClick={() => { setAvFilter("all"); setDomainFilter("all"); setPage(1); }}
                  style={{ border: "none", background: "none", fontSize: 11, color: "#D00026", fontWeight: 700, cursor: "pointer", fontFamily: "'Lexend',sans-serif", padding: 0 }}
                >
                  Clear all
                </button>
              )}
            </div>

            {/* Domain filter */}
            <div className="ib-sidebar-section">
              <p style={{ margin: "0 0 8px", fontSize: 9, fontWeight: 700, color: "#94aab5", textTransform: "uppercase", letterSpacing: "0.15em" }}>Domain</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 18 }}>
                {([
                  { val: "all",       label: "All Domains" },
                  { val: "Technical", label: "Technical" },
                  { val: "HR",        label: "HR" },
                  { val: "Marketing", label: "Marketing" },
                ] as { val: DomainFilter; label: string }[]).map(({ val, label }) => {
                  const domainColors: Record<string, string> = { all: "#285b6c", Technical: "#285b6c", HR: "#27BD66", Marketing: "#8b5cf6" };
                  const color = domainColors[val];
                  const active = domainFilter === val;
                  return (
                    <label
                      key={val}
                      className="ib-filter-btn"
                      onClick={() => { setDomainFilter(val); setPage(1); }}
                      style={{
                        display: "flex", alignItems: "center", gap: 9,
                        cursor: "pointer", padding: "6px 8px", borderRadius: 9,
                        background: active ? `${color}12` : "transparent",
                        border: active ? `1px solid ${color}30` : "1px solid transparent",
                      }}
                    >
                      <span style={{
                        width: 15, height: 15, borderRadius: "50%", flexShrink: 0,
                        border: active ? `4px solid ${color}` : "1.5px solid #c8d8de",
                        background: "#fff",
                      }} />
                      <span style={{ fontSize: 12, fontWeight: active ? 700 : 500, color: active ? color : "#2d4a55" }}>{label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div style={{ height: 1, background: "#e4edf1", margin: "0 0 18px" }} />

            {/* Availability */}
            <div className="ib-sidebar-section">
              <p style={{ margin: "0 0 8px", fontSize: 9, fontWeight: 700, color: "#94aab5", textTransform: "uppercase", letterSpacing: "0.15em" }}>Availability</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 20 }}>
                {([
                  { val: "all",          label: "All Students",   color: "#285b6c" },
                  { val: "available",    label: "Available",       color: "#27BD66" },
                  { val: "not_available",label: "In Class",        color: "#D00026" },
                ] as { val: "all"|"available"|"not_available"; label: string; color: string }[]).map(({ val, label, color }) => {
                  const active = avFilter === val;
                  return (
                    <label
                      key={val}
                      className="ib-filter-btn"
                      onClick={() => { setAvFilter(val); setPage(1); }}
                      style={{
                        display: "flex", alignItems: "center", gap: 9,
                        cursor: "pointer", padding: "6px 8px", borderRadius: 9,
                        background: active ? `${color}12` : "transparent",
                        border: active ? `1px solid ${color}30` : "1px solid transparent",
                      }}
                    >
                      <span style={{
                        width: 15, height: 15, borderRadius: "50%", flexShrink: 0,
                        border: active ? `4px solid ${color}` : "1.5px solid #c8d8de",
                        background: "#fff",
                      }} />
                      <span style={{ fontSize: 12, fontWeight: active ? 700 : 500, color: active ? color : "#2d4a55" }}>{label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div style={{ height: 1, background: "#e4edf1", margin: "0 0 18px" }} />

            {/* Export */}
            <div className="ib-sidebar-section" style={{ background: "#f7fafb", borderRadius: 14, padding: 12, border: "1px solid #e4edf1" }}>
              <p style={{ margin: "0 0 2px", fontSize: 9, fontWeight: 800, color: "#17313f", textTransform: "uppercase", letterSpacing: "0.13em" }}>Export</p>
              <p style={{ margin: "0 0 10px", fontSize: 11, color: "#94aab5", lineHeight: 1.5 }}>Download filtered records as CSV.</p>
              <button
                onClick={handleExport}
                style={{
                  width: "100%", padding: "9px 0", borderRadius: 10, border: "none",
                  background: exportPulse
                    ? "linear-gradient(135deg,#173f4e,#1e5c6e)"
                    : "linear-gradient(135deg,#285b6c,#3a8fa8)",
                  color: "#fff", fontSize: 12, fontWeight: 700,
                  cursor: "pointer", display: "flex", alignItems: "center",
                  justifyContent: "center", gap: 6,
                  boxShadow: "0 6px 16px rgba(40,91,108,0.28)",
                  transition: "all 0.18s",
                  transform: exportPulse ? "scale(0.97)" : "scale(1)",
                  fontFamily: "'Lexend',sans-serif",
                }}
              >
                <svg width="12" height="12" viewBox="0 0 13 13" fill="none">
                  <path d="M6.5 1v7M4 5.5l2.5 2.5 2.5-2.5M2 10v1.5a1 1 0 001 1h7a1 1 0 001-1V10" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                Export {filtered.length} records
              </button>
            </div>
          </div>

          {/* ── Table Panel ─────────────────────────────────────────── */}
          <div style={{
            flex: 1, minWidth: 0,
            background: "#fff",
            borderRadius: 20, border: "1px solid #e4edf1",
            boxShadow: "0 8px 28px rgba(21,67,91,0.07)",
            overflow: "hidden",
            animation: "ibFadeUp 0.35s 0.15s both ease",
          }}>
            {/* Toolbar */}
            <div
              className="ib-toolbar"
              style={{
                padding: "16px 22px", borderBottom: "1px solid #f0f5f7",
                display: "flex", alignItems: "center", justifyContent: "space-between",
                gap: 12, flexWrap: "wrap",
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: 14, fontWeight: 800, color: "#17313f", letterSpacing: "-0.02em" }}>Student Directory</h2>
                <p style={{ margin: "2px 0 0", fontSize: 11, color: "#94aab5" }}>
                  {loading
                    ? "Loading…"
                    : filtered.length === 0
                    ? "No results"
                    : `Showing ${Math.min((page - 1) * PER_PAGE + 1, filtered.length)}–${Math.min(page * PER_PAGE, filtered.length)} of ${filtered.length}`}
                </p>
              </div>

              <div className="ib-search-wrap" style={{ position: "relative" }}>
                <svg width="13" height="13" viewBox="0 0 14 14" fill="none" style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "#94aab5", pointerEvents: "none" }}>
                  <circle cx="6" cy="6" r="4" stroke="currentColor" strokeWidth="1.4"/>
                  <path d="M9 9l3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
                </svg>
                <input
                  type="text"
                  placeholder="Search name, reg no, dept…"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  className="ib-search-input"
                  style={{
                    paddingLeft: 32, paddingRight: 13, paddingTop: 8, paddingBottom: 8,
                    border: "1px solid #e4edf1", borderRadius: 999,
                    fontSize: 12, fontFamily: "'Lexend',sans-serif",
                    color: "#17313f", background: "#f7fafb",
                    outline: "none", width: 250,
                    transition: "border 0.12s, box-shadow 0.12s",
                  }}
                  onFocus={(e) => { e.currentTarget.style.borderColor = "#285b6c"; e.currentTarget.style.boxShadow = "0 0 0 3px rgba(40,91,108,0.1)"; }}
                  onBlur={(e)  => { e.currentTarget.style.borderColor = "#e4edf1"; e.currentTarget.style.boxShadow = "none"; }}
                />
              </div>
            </div>

            {/* Error */}
            {error && (
              <div style={{ padding: 24, textAlign: "center", color: "#D00026", fontSize: 13, fontFamily: "'Lexend',sans-serif" }}>
                ⚠ {error}
              </div>
            )}

            {/* Table */}
            <div className="ib-table-wrap" style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "#f7fafb" }}>
                    <th style={{ width: 4, padding: 0 }} />
                    {["Student", "Reg No", "Department", "Program / Sem", "Status"].map((col) => (
                      <th key={col} style={{
                        padding: "10px 18px", textAlign: "left",
                        fontSize: 9, fontFamily: "'Lexend',sans-serif",
                        fontWeight: 800, color: "#94aab5",
                        textTransform: "uppercase", letterSpacing: "0.14em",
                        borderBottom: "1px solid #f0f5f7", whiteSpace: "nowrap",
                      }}>
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading
                    ? Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} />)
                    : paginated.length === 0
                    ? (
                      <tr>
                        <td colSpan={6} style={{ padding: "48px", textAlign: "center", fontFamily: "'Lexend',sans-serif" }}>
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
                            <svg width="36" height="36" viewBox="0 0 40 40" fill="none">
                              <circle cx="20" cy="20" r="17" stroke="#e4edf1" strokeWidth="2"/>
                              <path d="M14 20h12M20 14v12" stroke="#c8d8de" strokeWidth="2" strokeLinecap="round"/>
                            </svg>
                            <p style={{ margin: 0, fontSize: 13, color: "#94aab5" }}>No students match your filters</p>
                          </div>
                        </td>
                      </tr>
                    )
                    : paginated.map((s, idx) => {
                      const name   = getName(s);
                      const dept   = getDept(s);
                      const prog   = getProgram(s);
                      const sem    = getSem(s);
                      const reg    = getRegNo(s);
                      const ds     = deptStyle(dept);
                      const isLast = idx === paginated.length - 1;

                      return (
                        <tr
                          key={s.id}
                          className="ib-row"
                          onClick={() => setSelected(s)}
                          style={{
                            borderBottom: isLast ? "none" : "1px solid #f0f5f7",
                            position: "relative",
                            animation: `ibRowIn 0.28s ${idx * 0.04}s both ease`,
                          }}
                        >
                          <td style={{ padding: 0, width: 4, position: "relative" }}>
                            <span className="ib-row-accent" />
                          </td>

                          {/* Name */}
                          <td style={{ padding: "13px 18px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <div style={{
                                width: 36, height: 36, borderRadius: "50%",
                                background: avatarGrad(name),
                                display: "flex", alignItems: "center", justifyContent: "center",
                                color: "#fff", fontSize: 12, fontWeight: 700,
                                fontFamily: "'Lexend',sans-serif", flexShrink: 0,
                                boxShadow: "0 3px 10px rgba(0,0,0,0.12)",
                              }}>
                                {initials(name)}
                              </div>
                              <span style={{ fontSize: 13, fontWeight: 700, color: "#17313f", whiteSpace: "nowrap" }}>{name}</span>
                            </div>
                          </td>

                          {/* Reg */}
                          <td style={{ padding: "13px 18px" }}>
                            <span style={{ fontSize: 12, color: "#6e8d9a", fontFamily: "'Lexend',sans-serif", fontWeight: 500 }}>{reg}</span>
                          </td>

                          {/* Dept — full text, no truncation */}
                          <td className="ib-hide-mobile" style={{ padding: "13px 18px" }}>
                            <span style={{
                              display: "inline-flex", alignItems: "center", gap: 5,
                              fontSize: 11, fontWeight: 700, color: ds.text,
                              background: ds.bg, borderRadius: 999, padding: "3px 9px",
                              whiteSpace: "normal", wordBreak: "break-word", maxWidth: 220,
                            }}>
                              <span style={{ width: 5, height: 5, borderRadius: "50%", background: ds.dot, flexShrink: 0 }} />
                              {dept}
                            </span>
                          </td>

                          {/* Program */}
                          <td className="ib-hide-mobile" style={{ padding: "13px 18px" }}>
                            <span style={{ fontSize: 12, color: "#2d4a55", fontFamily: "'Lexend',sans-serif" }}>{prog}</span>
                            {sem !== "—" && <span style={{ marginLeft: 5, fontSize: 11, color: "#94aab5" }}>· Sem {sem}</span>}
                          </td>

                          {/* Status */}
                          <td style={{ padding: "13px 18px" }}>
                            {s.avail === "available" ? (
                              <span style={{
                                display: "inline-flex", alignItems: "center", gap: 5,
                                padding: "3px 10px", borderRadius: 999,
                                background: "rgba(39,189,102,0.09)",
                                border: "1px solid rgba(39,189,102,0.22)",
                                color: "#1D7942", fontSize: 11, fontWeight: 700,
                                fontFamily: "'Lexend',sans-serif", whiteSpace: "nowrap",
                              }}>
                                <span className="ib-pulse-dot" style={{ width: 5, height: 5, background: "#27BD66" }} />
                                Available
                              </span>
                            ) : (
                              <span style={{
                                display: "inline-flex", alignItems: "center", gap: 5,
                                padding: "3px 10px", borderRadius: 999,
                                background: "rgba(208,0,38,0.06)",
                                border: "1px solid rgba(208,0,38,0.18)",
                                color: "#A8001E", fontSize: 11, fontWeight: 700,
                                fontFamily: "'Lexend',sans-serif", whiteSpace: "nowrap",
                              }}>
                                <span style={{ width: 5, height: 5, background: "#D00026", borderRadius: "50%" }} />
                                In Class
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  }
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {!loading && totalPages > 1 && (
              <div style={{
                padding: "12px 22px", borderTop: "1px solid #f0f5f7",
                display: "flex", alignItems: "center", justifyContent: "space-between",
                flexWrap: "wrap", gap: 8,
              }}>
                <span style={{ fontSize: 11, color: "#94aab5", fontFamily: "'Lexend',sans-serif" }}>
                  Page {page} of {totalPages}
                </span>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    style={{
                      width: 30, height: 30, borderRadius: 8,
                      border: "1px solid #e4edf1", background: "#fff",
                      opacity: page === 1 ? 0.3 : 1, cursor: page === 1 ? "not-allowed" : "pointer",
                      display: "flex", alignItems: "center", justifyContent: "center", color: "#17313f",
                    }}
                  >
                    <svg width="10" height="10" viewBox="0 0 11 11" fill="none"><path d="M7 2L3.5 5.5 7 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  </button>
                  {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
                      style={{
                        width: 30, height: 30, borderRadius: 8,
                        border: p === page ? "none" : "1px solid #e4edf1",
                        background: p === page ? "linear-gradient(135deg,#285b6c,#3a8fa8)" : "#fff",
                        color: p === page ? "#fff" : "#17313f",
                        fontSize: 12, fontFamily: "'Lexend',sans-serif",
                        fontWeight: p === page ? 700 : 500, cursor: "pointer",
                        boxShadow: p === page ? "0 3px 10px rgba(40,91,108,0.28)" : "none",
                      }}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    style={{
                      width: 30, height: 30, borderRadius: 8,
                      border: "1px solid #e4edf1", background: "#fff",
                      opacity: page === totalPages ? 0.3 : 1, cursor: page === totalPages ? "not-allowed" : "pointer",
                      display: "flex", alignItems: "center", justifyContent: "center", color: "#17313f",
                    }}
                  >
                    <svg width="10" height="10" viewBox="0 0 11 11" fill="none"><path d="M4 2l3.5 3.5L4 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Profile Modal */}
      {selected && "netid" in selected && (
        <ProfileModal student={selected} onClose={() => setSelected(null)} />
      )}
    </>
  );
}
