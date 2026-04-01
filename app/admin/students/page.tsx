/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabase";

// ─── Academic calendar (inline — no external lib needed) ──────────────────────
type AcademicDayStatus = {
  date: string;
  dayOrder: number | null;
  isHoliday: boolean;
  title: string | null;
  source: "planner" | "unknown";
};

// Your data stores day_order as a scalar on attendance, not a planner array.
// This returns [] so the shared map stays empty; getAcademicDayStatus reads
// attendance.day_order directly per-student instead.
function extractAcademicDayStatusRows(_data: any): Array<{
  date: string;
  day_order: number | null;
  is_holiday: boolean;
  title: string | null;
}> {
  return [];
}

function getAcademicDayStatus(
  studentData: any,
  academicDayMap?: Map<string, AcademicDayStatus>,
  now: Date = new Date(),
): AcademicDayStatus {
  const dateKey = now.toISOString().slice(0, 10);

  // Map will always be empty for this data shape, but keep the check.
  if (academicDayMap?.has(dateKey)) return academicDayMap.get(dateKey)!;

  // data.attendance.day_order is the scalar day order (e.g. 3, 4 …)
  try {
    const raw = studentData?.attendance?.day_order;
    const dayOrder =
      raw !== null && raw !== undefined && !Number.isNaN(Number(raw))
        ? Number(raw)
        : null;

    if (dayOrder !== null && dayOrder > 0) {
      return {
        date: dateKey,
        dayOrder,
        isHoliday: false,
        title: null,
        source: "planner",
      };
    }
  } catch {
    /* fall through */
  }

  return {
    date: dateKey,
    dayOrder: null,
    isHoliday: false,
    title: null,
    source: "unknown",
  };
}

// ─── Types ────────────────────────────────────────────────────────────────────
type AvailStatus = "available" | "in_class" | "busy";
type DomainFilter = "all" | "Technical" | "HR" | "Marketing";

interface StudentRow {
  id: string;
  netid: string;
  data: any;
  avail: AvailStatus;
  availReason?: string;
  availEnd?: string;
  domain: string;
  domainBucket: DomainFilter | null;
}

// ─── Timetable grids ──────────────────────────────────────────────────────────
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

const BATCH1_GRID: Record<number, Record<number, string>> = {
  1: { 1:"A", 2:"A", 3:"F", 4:"F", 5:"G", 6:"P6", 7:"P7", 8:"P8", 9:"P9", 10:"P10", 11:"L11", 12:"L12" },
  2: { 1:"P11",2:"P12",3:"P13",4:"P14",5:"P15",6:"B",7:"B",8:"G",9:"G",10:"A",11:"L21",12:"L22" },
  3: { 1:"C", 2:"C", 3:"A", 4:"D", 5:"B", 6:"P26",7:"P27",8:"P28",9:"P29",10:"P30",11:"L31",12:"L32" },
  4: { 1:"P31",2:"P32",3:"P33",4:"P34",5:"P35",6:"D",7:"D",8:"B",9:"E",10:"C",11:"L41",12:"L42" },
  5: { 1:"E", 2:"E", 3:"C", 4:"F", 5:"D", 6:"P46",7:"P47",8:"P48",9:"P49",10:"P50",11:"L51",12:"L52" },
};

const BATCH2_GRID: Record<number, Record<number, string>> = {
  1: { 1:"P1",2:"P2",3:"P3",4:"P4",5:"P5",6:"A",7:"A",8:"F",9:"F",10:"G",11:"L11",12:"L12" },
  2: { 1:"B",2:"B",3:"G",4:"G",5:"A",6:"P16",7:"P17",8:"P18",9:"P19",10:"P20",11:"L21",12:"L22" },
  3: { 1:"P21",2:"P22",3:"P23",4:"P24",5:"P25",6:"C",7:"C",8:"A",9:"D",10:"B",11:"L31",12:"L32" },
  4: { 1:"D",2:"D",3:"B",4:"E",5:"C",6:"P36",7:"P37",8:"P38",9:"P39",10:"P40",11:"L41",12:"L42" },
  5: { 1:"P41",2:"P42",3:"P43",4:"P44",5:"P45",6:"E",7:"E",8:"C",9:"F",10:"D",11:"L51",12:"L52" },
};

// ─── Domain bucketing ─────────────────────────────────────────────────────────
const TECHNICAL_KEYWORDS = [
  "artificial intelligence","machine learning","web dev","frontend","backend",
  "fullstack","full stack","cyber","software","data","cloud","devops",
  "mobile","android","ios","ui/ux","ux","ui","design","blockchain",
  "embedded","iot","computer vision","nlp","deep learning","ml",
];
const HR_KEYWORDS        = ["hr","human resource","recruitment","people","talent"];
const MARKETING_KEYWORDS = ["marketing","growth","brand","content","social media","seo","digital"];

function bucketDomain(domain: string): DomainFilter | null {
  if (!domain || domain === "—") return null;
  const d = domain.toLowerCase();
  if (HR_KEYWORDS.some((k) => d.includes(k)))        return "HR";
  if (MARKETING_KEYWORDS.some((k) => d.includes(k))) return "Marketing";
  if (TECHNICAL_KEYWORDS.some((k) => d.includes(k))) return "Technical";
  return null;
}

// ─── Timetable helpers ────────────────────────────────────────────────────────
function getActiveSlot(dayOrder: number, batch: string): string | null {
  const now = new Date();
  const cur = now.getHours() * 60 + now.getMinutes();
  const grid = batch === "2" ? BATCH2_GRID : BATCH1_GRID;
  const dayGrid = grid[dayOrder];
  if (!dayGrid) return null;
  for (const p of PERIODS) {
    const [sh, sm] = p.start.split(":").map(Number);
    const [eh, em] = p.end.split(":").map(Number);
    if (cur >= sh * 60 + sm && cur < eh * 60 + em) return dayGrid[p.period] ?? null;
  }
  return null;
}

function normalizeSlot(slot: string): string {
  return slot.replace(/\s+/g, "").toUpperCase();
}

function isInClass(
  studentData: any,
  academicDayMap?: Map<string, AcademicDayStatus>,
): boolean {
  try {
    const academicDay = getAcademicDayStatus(studentData, academicDayMap, new Date());
    if (academicDay.isHoliday) return false;
    const dayOrder = academicDay.dayOrder;
    if (!dayOrder) return false;
    const batch   = studentData?.timetable?.student_info?.batch ?? "1";
    const courses: any[] = studentData?.timetable?.courses ?? [];
    if (courses.length === 0) return false;
    const activeSlot = getActiveSlot(Number(dayOrder), String(batch));
    if (!activeSlot) return false;
    return courses.some((c: any) => {
      const raw    = normalizeSlot(c.slot ?? "");
      const active = normalizeSlot(activeSlot);
      return raw === active || raw.startsWith(active) || active.startsWith(raw.replace(/-+$/, ""));
    });
  } catch { return false; }
}

// ─── Availability DB check ────────────────────────────────────────────────────
type AvailRec = {
  status: string;
  start_date: string | null;
  end_date: string | null;
  reason: string | null;
  custom_reason: string | null;
};

function checkBusy(
  regNo: string,
  availabilityMap: Map<string, AvailRec>,
): { busy: boolean; reason?: string; endDate?: string } {
  const rec = availabilityMap.get(regNo);
  if (!rec || rec.status !== "not_available") return { busy: false };
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const start = rec.start_date ? new Date(rec.start_date) : null;
  const end   = rec.end_date   ? new Date(rec.end_date)   : null;
  if (start) start.setHours(0, 0, 0, 0);
  if (end)   end.setHours(0, 0, 0, 0);
  const active = (!start || today >= start) && (!end || today <= end);
  if (!active) return { busy: false };
  return {
    busy: true,
    reason: rec.custom_reason || rec.reason || undefined,
    endDate: rec.end_date || undefined,
  };
}

// ─── Misc helpers ─────────────────────────────────────────────────────────────
function dig(obj: any, path: string, fallback: any = "") {
  return path.split(".").reduce((o: any, k: string) => (o != null ? o[k] : undefined), obj) ?? fallback;
}
function s2(v: any): string {
  return v && typeof v === "object" ? (v.name || JSON.stringify(v)) : String(v || "—");
}
function initials(name: string) {
  return name.split(" ").slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");
}
function formatTime(d: Date) {
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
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

const DOMAIN_STYLE: Record<string, { bg: string; text: string; dot: string }> = {
  Technical: { bg: "rgba(40,91,108,0.08)",  text: "#1e5c6e", dot: "#285b6c" },
  HR:        { bg: "rgba(39,189,102,0.10)", text: "#1D7942", dot: "#27BD66" },
  Marketing: { bg: "rgba(139,92,246,0.10)", text: "#6d28d9", dot: "#8b5cf6" },
};
function domainStyle(bucket: DomainFilter | null) {
  if (!bucket) return null;
  return DOMAIN_STYLE[bucket] ?? DOMAIN_STYLE.Technical;
}

// ─── CSS ──────────────────────────────────────────────────────────────────────
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Lexend:wght@300;400;500;600;700;800&display=swap');
  *, *::before, *::after { box-sizing: border-box; }

  .ib-page {
    font-family: 'Lexend', sans-serif;
    width: 100%;
    max-width: 100%;
    overflow-x: hidden;
  }

  @keyframes ibFadeUp  { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:translateY(0)} }
  @keyframes ibModalIn { from{opacity:0;transform:scale(.94) translateY(20px)} to{opacity:1;transform:scale(1) translateY(0)} }
  @keyframes ibBackdropIn { from{opacity:0} to{opacity:1} }
  @keyframes ibRowIn   { from{opacity:0;transform:translateX(-6px)} to{opacity:1;transform:translateX(0)} }
  @keyframes ibShimmer { 0%{background-position:-400px 0} 100%{background-position:400px 0} }
  @keyframes ibPulse   { 0%,100%{box-shadow:0 0 0 0 rgba(39,189,102,.4)} 50%{box-shadow:0 0 0 5px rgba(39,189,102,0)} }
  @keyframes ibSpin    { to{transform:rotate(360deg)} }

  .ib-stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    width: 100%;
  }
  .ib-stat {
    border-radius: 14px; padding: 12px 14px;
    display: flex; align-items: center; gap: 10px;
    transition: transform .2s; min-width: 0; overflow: hidden;
  }
  .ib-stat:hover { transform: translateY(-2px); }
  .ib-stat-ico {
    width: 38px; height: 38px; border-radius: 9px;
    background: rgba(255,255,255,0.13);
    display: flex; align-items:center; justify-content:center; flex-shrink:0;
  }
  .ib-sv  { font-size: 22px; font-weight: 800; color:#fff; letter-spacing: -0.04em; line-height:1; margin:2px 0; white-space: nowrap; }
  .ib-sl  { font-size: 7.5px; font-weight:700; color:rgba(255,255,255,0.65); text-transform:uppercase; letter-spacing:.14em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ib-ss  { font-size: 9px; color:rgba(255,255,255,0.5); white-space:nowrap; }

  .ib-layout { display:flex; gap:14px; align-items:flex-start; width:100%; min-width:0; }

  .ib-sb {
    width: 220px; flex-shrink: 0; background: #fff;
    border-radius: 22px; border: 1px solid #e4edf1;
    box-shadow: 0 8px 24px rgba(21,67,91,.06);
    position: sticky; top: 16px; padding: 18px;
    animation: ibFadeUp .35s .1s both ease;
  }
  .ib-sb-eyebrow { font-size: 9px; font-weight: 700; color: #94aab5; text-transform: uppercase; letter-spacing: .16em; margin: 0 0 14px; }
  .ib-sb-section-title { font-size: 8px; font-weight: 700; color: #94aab5; text-transform: uppercase; letter-spacing: .15em; margin-bottom: 6px; }
  .ib-radio { display:flex; align-items:center; gap:8px; cursor:pointer; padding:5px 8px; border-radius:9px; border:1px solid transparent; transition:all .1s; }
  .ib-radio:hover { transform: translateX(2px); }
  .ib-dot { width:13px; height:13px; border-radius:50%; flex-shrink:0; background:#fff; }

  .ib-mf { display: none; background:#fff; border-radius:18px; border:1px solid #e4edf1; box-shadow:0 4px 14px rgba(21,67,91,.06); overflow:hidden; width: 100%; }
  .ib-mf-head { display:flex; align-items:center; justify-content:space-between; padding:13px 15px; cursor:pointer; user-select:none; }
  .ib-mf-body { padding:0 15px 15px; border-top:1px solid #f0f5f7; }
  .ib-chips   { display:flex; gap:6px; flex-wrap:wrap; padding-top:10px; }
  .ib-chip    { padding:5px 12px; border-radius:999px; font-size:11px; font-weight:600; cursor:pointer; border:1.5px solid #e4edf1; background:#fff; color:#2d4a55; transition:all .12s; font-family:'Lexend',sans-serif; }
  .ib-chip-av  { background:rgba(40,91,108,.1);  border-color:#285b6c44; color:#285b6c; }
  .ib-chip-ok  { background:rgba(39,189,102,.1); border-color:#27BD6644; color:#1D7942; }
  .ib-chip-cls { background:rgba(208,0,38,.07);  border-color:#D0002644; color:#A8001E; }
  .ib-chip-bsy { background:rgba(245,158,11,.1); border-color:#f59e0b44; color:#92400e; }
  .ib-chip-dom { background:rgba(40,91,108,.1);  border-color:#285b6c44; color:#285b6c; }

  .ib-panel {
    flex: 1; min-width: 0; background: #fff;
    border-radius: 22px; border: 1px solid #e4edf1;
    box-shadow: 0 8px 24px rgba(21,67,91,.06);
    display: flex; flex-direction: column;
    animation: ibFadeUp .35s .15s both ease; overflow: hidden;
  }
  .ib-toolbar {
    padding: 16px 20px; border-bottom: 1px solid #f0f5f7;
    display: flex; align-items: center; justify-content: space-between;
    gap: 10px; flex-shrink: 0; flex-wrap: wrap;
  }

  .ib-tscroll { width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; overscroll-behavior-x: contain; cursor: grab; }
  .ib-tscroll:active { cursor: grabbing; }
  .ib-tscroll table { width: 100%; min-width: 560px; border-collapse: collapse; }

  .ib-row { transition:background .1s; cursor:pointer; }
  .ib-row:hover { background:rgba(40,91,108,.035) !important; }
  .ib-row:hover .ib-accent { opacity:1; transform:scaleY(1); }
  .ib-accent { position:absolute; left:0; top:10%; height:80%; width:3px; border-radius:0 3px 3px 0; background:linear-gradient(180deg,#285b6c,#49a6d9); opacity:0; transform:scaleY(.4); transition:opacity .1s,transform .1s; }

  .ib-pulse { animation:ibPulse 2s infinite; border-radius:50%; }
  .ib-spin  { animation:ibSpin .7s linear infinite; }

  .ib-skeleton { height:11px; border-radius:5px; background:linear-gradient(90deg,#e8edf0 25%,#f3f7f9 50%,#e8edf0 75%); background-size:400px 100%; animation:ibShimmer 1.4s infinite linear; }

  .ib-search { padding: 7px 12px 7px 32px; border: 1px solid #e4edf1; border-radius: 999px; font-size: 12px; font-family: 'Lexend', sans-serif; color: #17313f; background: #f7fafb; outline: none; transition: border .12s, box-shadow .12s; width: 100%; }
  .ib-search:focus { border-color: #285b6c; box-shadow: 0 0 0 3px rgba(40,91,108,.1); }

  .ib-refreshbtn { width: 30px; height: 30px; border-radius: 8px; border: 1px solid #e4edf1; background: #f7fafb; display: flex; align-items: center; justify-content: center; cursor: pointer; color: #285b6c; flex-shrink: 0; transition: all .12s; }
  .ib-refreshbtn:hover { background: #e4edf1; }

  .ib-expbtn { width:100%; padding:8px 0; border-radius:10px; border:none; background:linear-gradient(135deg,#285b6c,#3a8fa8); color:#fff; font-size:11.5px; font-weight:700; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:5px; box-shadow:0 4px 12px rgba(40,91,108,.28); font-family:'Lexend',sans-serif; transition:all .15s; }
  .ib-expbtn:active { transform:scale(.97); }

  .ib-pgbar { padding: 10px 20px; border-top: 1px solid #f0f5f7; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 5px; flex-shrink: 0; }
  .ib-pgbtn { width:28px; height:28px; border-radius:7px; border:1px solid #e4edf1; background:#fff; display:flex; align-items:center; justify-content:center; cursor:pointer; color:#17313f; transition:all .12s; font-size:11.5px; font-family:'Lexend',sans-serif; }
  .ib-pgbtn.on { background:linear-gradient(135deg,#285b6c,#3a8fa8); border:none; color:#fff; font-weight:700; box-shadow:0 3px 8px rgba(40,91,108,.28); }
  .ib-pgbtn:disabled { opacity:.3; cursor:not-allowed; }

  .ib-bd { position:fixed; inset:0; z-index:1000; background:rgba(15,40,52,.6); backdrop-filter:blur(8px); display:flex; align-items:center; justify-content:flex-end; padding:16px; animation:ibBackdropIn .18s ease forwards; }
  .ib-mc { width:480px; max-height:92vh; overflow-y:auto; background:#fff; border-radius:26px; box-shadow:0 32px 80px rgba(15,40,52,.24); font-family:'Lexend',sans-serif; animation:ibModalIn .26s cubic-bezier(.34,1.4,.64,1) forwards; }
  .ib-xbtn { position:absolute; top:12px; right:12px; width:32px; height:32px; border-radius:50%; border:none; background:rgba(255,255,255,.14); color:#fff; font-size:17px; font-weight:600; display:flex; align-items:center; justify-content:center; cursor:pointer; transition:transform .18s,background .18s; }
  .ib-xbtn:hover { transform:rotate(90deg) scale(1.1); background:rgba(208,0,38,.2) !important; }

  /* ─── RESPONSIVE — strictly unchanged ─── */
  @media (max-width: 900px) {
    .ib-layout { flex-direction: column; }
    .ib-sb     { display: none; }
    .ib-mf     { display: block; }
  }
  @media (max-width: 600px) {
    .ib-stats  { gap: 8px; }
    .ib-stat   { padding: 10px 10px; gap: 8px; border-radius: 12px; }
    .ib-stat-ico { width: 32px; height: 32px; border-radius: 8px; }
    .ib-sv     { font-size: 18px; }
    .ib-sl     { font-size: 7px; }
    .ib-ss     { display: none; }
    .ib-toolbar { padding: 11px 13px; }
    .ib-panel  { border-radius: 16px; }
    .ib-mc     { width: calc(100vw - 20px) !important; }
    .ib-bd     { align-items: flex-end !important; padding: 10px; }
  }
  @media (max-width: 400px) {
    .ib-stat-ico { display: none; }
    .ib-stat   { padding: 8px 10px; }
    .ib-sv     { font-size: 16px; }
  }
`;

// ─── Skeleton ─────────────────────────────────────────────────────────────────
function SkeletonRow() {
  return (
    <tr>
      <td style={{ padding: 0, width: 4 }} />
      {[34, 110, 90, 120, 80, 60].map((w, i) => (
        <td key={i} style={{ padding: "14px 16px" }}>
          <div className="ib-skeleton" style={{ width: w }} />
        </td>
      ))}
    </tr>
  );
}

// ─── Status badge ─────────────────────────────────────────────────────────────
function StatusBadge({ avail }: { avail: AvailStatus }) {
  if (avail === "available") return (
    <span style={{ display:"inline-flex", alignItems:"center", gap:5, padding:"3px 10px", borderRadius:999, background:"#eef7f2", border:"1px solid #cfe7d8", color:"#1f7a45", fontSize:11, fontWeight:700, fontFamily:"'Lexend',sans-serif" }}>
      <span className="ib-pulse" style={{ width:6, height:6, background:"#27BD66", borderRadius:"50%" }} />
      Available
    </span>
  );
  if (avail === "in_class") return (
    <span style={{ display:"inline-flex", alignItems:"center", gap:5, padding:"3px 10px", borderRadius:999, background:"#f9ece8", border:"1px solid #f1d2ca", color:"#b0442f", fontSize:11, fontWeight:700, fontFamily:"'Lexend',sans-serif" }}>
      <span style={{ width:6, height:6, background:"#df5a3f", borderRadius:"50%" }} />
      In Class
    </span>
  );
  return (
    <span style={{ display:"inline-flex", alignItems:"center", gap:5, padding:"3px 10px", borderRadius:999, background:"rgba(245,158,11,.09)", border:"1px solid rgba(245,158,11,.3)", color:"#92400e", fontSize:11, fontWeight:700, fontFamily:"'Lexend',sans-serif" }}>
      <span style={{ width:6, height:6, background:"#f59e0b", borderRadius:"50%" }} />
      Busy
    </span>
  );
}

// ─── Profile Modal ────────────────────────────────────────────────────────────
function ProfileModal({ student, onClose }: { student: StudentRow; onClose: () => void }) {
  const d       = student.data;
  const name    = s2(dig(d,"timetable.student_info.name")||dig(d,"attendance.student_info.name")||student.netid);
  const dept    = s2(dig(d,"timetable.student_info.department")||dig(d,"attendance.student_info.department"));
  const program = s2(dig(d,"timetable.student_info.program")||dig(d,"attendance.student_info.program"));
  const semester= s2(dig(d,"timetable.student_info.semester")||dig(d,"attendance.student_info.semester"));
  const regNo   = s2(dig(d,"timetable.student_info.registration_number")||dig(d,"attendance.student_info.registration_number"));
  const mobile  = s2(dig(d,"timetable.student_info.mobile"));
  const batch   = s2(dig(d,"timetable.student_info.batch"));
  const spec    = s2(dig(d,"attendance.student_info.specialization"));
  const faRaw   = dig(d,"timetable.advisors.faculty_advisor");
  const faName  = s2(faRaw?.name||faRaw||"—");
  const faEmail = s2(faRaw?.email||"—");
  const faPhone = s2(faRaw?.phone||"—");

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const statusConfig =
    student.avail === "available"
      ? { bg:"rgba(39,189,102,.2)", text:"#8cd8a6", dot:"#27BD66", label:"Available Now" }
      : student.avail === "in_class"
      ? { bg:"rgba(223,90,63,.18)", text:"#ffb2a2", dot:"#ff7f66", label:"In Class" }
      : { bg:"rgba(245,158,11,.2)", text:"#fcd34d", dot:"#f59e0b", label:"Busy" };

  const fields = [
    { label:"Department", value:dept },
    { label:"Program",    value:program },
    { label:"Semester",   value:semester !== "—" ? `Sem ${semester}` : "—" },
    { label:"Batch",      value:batch },
    { label:"Domain",     value:student.domain || "—" },
    { label:"Mobile",     value:mobile },
  ];

  return (
    <div className="ib-bd" onClick={onClose}>
      <div className="ib-mc" onClick={(e) => e.stopPropagation()}>
        <div style={{ background:"linear-gradient(135deg,#173f4e 0%,#285b6c 100%)", padding:"24px 24px 20px", borderRadius:"26px 26px 0 0", position:"relative" }}>
          <button onClick={onClose} className="ib-xbtn">×</button>
          <div style={{ display:"flex", alignItems:"center", gap:14 }}>
            <div style={{ width:56, height:56, borderRadius:"50%", background:avatarGrad(name), display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontSize:18, fontWeight:700, border:"2.5px solid rgba(255,255,255,.25)", flexShrink:0 }}>
              {initials(name)}
            </div>
            <div>
              <p style={{ margin:0, fontSize:17, fontWeight:600, color:"#fff", letterSpacing:"-0.03em" }}>{name}</p>
              <p style={{ margin:"3px 0 0", fontSize:10, color:"rgba(255,255,255,.6)", letterSpacing:".04em" }}>{regNo}</p>
              <span style={{ display:"inline-flex", alignItems:"center", gap:5, marginTop:7, padding:"3px 11px", borderRadius:999, background:statusConfig.bg, color:statusConfig.text, fontSize:11, fontWeight:600 }}>
                <span style={{ width:5, height:5, borderRadius:"50%", background:statusConfig.dot }} />
                {statusConfig.label}
              </span>
            </div>
          </div>
        </div>

        <div style={{ padding:"20px 24px", display:"flex", flexDirection:"column", gap:14 }}>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
            {fields.map(({ label, value }) => (
              <div key={label} style={{ background:"#fbfcfd", borderRadius:18, padding:"10px 14px", border:"1px solid #e8eef2" }}>
                <p style={{ margin:0, fontSize:8, fontWeight:700, color:"#94aab5", textTransform:"uppercase", letterSpacing:".14em" }}>{label}</p>
                <p style={{ margin:"4px 0 0", fontSize:13, fontWeight:600, color:"#17313f", wordBreak:"break-word", letterSpacing:"-0.02em" }}>{value}</p>
              </div>
            ))}
          </div>

          {spec && spec !== "—" && (
            <div style={{ background:"#fbfcfd", borderRadius:18, padding:"10px 14px", border:"1px solid #e8eef2" }}>
              <p style={{ margin:0, fontSize:8, fontWeight:700, color:"#94aab5", textTransform:"uppercase", letterSpacing:".14em" }}>Specialization</p>
              <p style={{ margin:"4px 0 0", fontSize:13, fontWeight:600, color:"#17313f", letterSpacing:"-0.02em" }}>{spec}</p>
            </div>
          )}

          {faName !== "—" && (
            <div style={{ background:"rgba(40,91,108,.04)", borderRadius:18, padding:"14px 16px", border:"1px solid rgba(40,91,108,.12)" }}>
              <p style={{ margin:"0 0 10px", fontSize:8, fontWeight:700, color:"#285b6c", textTransform:"uppercase", letterSpacing:".14em" }}>Faculty Advisor</p>
              <div style={{ display:"flex", alignItems:"flex-start", gap:10 }}>
                <div style={{ width:34, height:34, borderRadius:"50%", background:"linear-gradient(135deg,#285b6c,#49a6d9)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M8 7a3 3 0 100-6 3 3 0 000 6zm-5 8a5 5 0 0110 0H3z" fill="white" fillOpacity=".9"/></svg>
                </div>
                <div style={{ flex:1, minWidth:0 }}>
                  <p style={{ margin:0, fontSize:13, fontWeight:600, color:"#17313f", letterSpacing:"-0.02em" }}>{faName}</p>
                  {faEmail !== "—" && <p style={{ margin:"3px 0 0", fontSize:11, color:"#285b6c", wordBreak:"break-all" }}>{faEmail}</p>}
                  {faPhone !== "—" && <p style={{ margin:"2px 0 0", fontSize:11, color:"#285b6c" }}>{faPhone}</p>}
                </div>
              </div>
            </div>
          )}

          {student.avail === "busy" && student.availReason && (
            <div style={{ background:"rgba(245,158,11,.05)", border:"1px solid rgba(245,158,11,.22)", borderRadius:18, padding:"12px 14px" }}>
              <p style={{ margin:0, fontSize:8, fontWeight:700, color:"#92400e", textTransform:"uppercase", letterSpacing:".14em" }}>Busy Reason</p>
              <p style={{ margin:"4px 0 0", fontSize:13, color:"#17313f", letterSpacing:"-0.02em" }}>{student.availReason}</p>
              {student.availEnd && <p style={{ margin:"3px 0 0", fontSize:11, color:"#94aab5" }}>Until: {student.availEnd}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AdminStudentsPage() {
  const [students, setStudents]         = useState<StudentRow[]>([]);
  const [loading, setLoading]           = useState(true);
  const [refreshing, setRefreshing]     = useState(false);
  const [error, setError]               = useState<string | null>(null);
  const [search, setSearch]             = useState("");
  const [avFilter, setAvFilter]         = useState<"all" | AvailStatus>("all");
  const [domainFilter, setDomainFilter] = useState<DomainFilter>("all");
  const [page, setPage]                 = useState(1);
  const [selected, setSelected]         = useState<StudentRow | null>(null);
  const [mfOpen, setMfOpen]             = useState(false);
  const [exportPulse, setExportPulse]   = useState(false);
  const [currentTime, setCurrentTime] = useState<Date | null>(null);
  const tscrollRef                      = useRef<HTMLDivElement>(null);

  const PER_PAGE = 10;
  const AUTO_REFRESH_MS = 10 * 60 * 1000;

useEffect(() => {
  setCurrentTime(new Date());
  const t = setInterval(() => setCurrentTime(new Date()), 60_000);
  return () => clearInterval(t);
}, []);

  useEffect(() => {
    const el = tscrollRef.current;
    if (!el) return;
    let isDown = false, startX = 0, scrollLeft = 0;
    const onDown = (e: MouseEvent) => { isDown = true; startX = e.pageX - el.offsetLeft; scrollLeft = el.scrollLeft; el.style.cursor = "grabbing"; };
    const onUp   = () => { isDown = false; el.style.cursor = "grab"; };
    const onMove = (e: MouseEvent) => { if (!isDown) return; e.preventDefault(); el.scrollLeft = scrollLeft - (e.pageX - el.offsetLeft - startX); };
    el.addEventListener("mousedown", onDown);
    window.addEventListener("mouseup", onUp);
    el.addEventListener("mousemove", onMove);
    return () => { el.removeEventListener("mousedown", onDown); window.removeEventListener("mouseup", onUp); el.removeEventListener("mousemove", onMove); };
  }, []);

  const load = useCallback(async (isManual = false) => {
    if (!supabase) { setLoading(false); return; }
    try {
      if (isManual) setRefreshing(true);
      else          setLoading(true);

      const [studsRes, availRes, profileRes] = await Promise.all([
        supabase.from("students").select("id, netid, data"),
        supabase.from("availability").select("netid, status, start_date, end_date, reason, custom_reason"),
        supabase.from("student_profiles").select("registration_number, primary_domain"),
      ]);
      if (studsRes.error) throw studsRes.error;

      // Build academic day map — returns empty since extractAcademicDayStatusRows
      // returns [] for this data shape. getAcademicDayStatus reads
      // attendance.day_order directly per-student as fallback.
      const academicDayMap = new Map(
        ((studsRes.data ?? []) as Array<{ data: any }>)
          .flatMap((s) => extractAcademicDayStatusRows(s.data))
          .map((row) => [row.date, {
            date: row.date,
            dayOrder: typeof row.day_order === "number" && row.day_order > 0 ? row.day_order : null,
            isHoliday: Boolean(row.is_holiday),
            title: row.title?.trim() || null,
            source: "planner" as const,
          }]),
      );

      const availabilityMap = new Map<string, AvailRec>(
        ((availRes.data ?? []) as any[]).map((r) => [r.netid, {
          status: r.status,
          start_date: r.start_date,
          end_date: r.end_date,
          reason: r.reason,
          custom_reason: r.custom_reason,
        }]),
      );

      const domainMap = new Map<string, string>(
        ((profileRes.data ?? []) as any[])
          .filter((r) => r.registration_number && r.primary_domain)
          .map((r) => [r.registration_number, r.primary_domain]),
      );

      const rows: StudentRow[] = (studsRes.data ?? []).map((s: any) => {
        const regNo = s2(
          dig(s.data, "timetable.student_info.registration_number") ||
          dig(s.data, "attendance.student_info.registration_number") || s.netid
        );
        const busyCheck = checkBusy(regNo, availabilityMap);
        const inClass   = isInClass(s.data, academicDayMap);
        const rawDomain = domainMap.get(regNo) || "";
        let avail: AvailStatus = "available";
        if (busyCheck.busy) avail = "busy";
        else if (inClass)   avail = "in_class";
        return {
          id: s.id, netid: s.netid, data: s.data, avail,
          availReason: busyCheck.reason, availEnd: busyCheck.endDate,
          domain: rawDomain || "—",
          domainBucket: rawDomain ? bucketDomain(rawDomain) : null,
        };
      });

      setStudents(rows);
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? "Failed to load students");
    } finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = setInterval(() => load(), AUTO_REFRESH_MS);
    return () => clearInterval(t);
  }, [load, AUTO_REFRESH_MS]);

  const getName    = useCallback((s: StudentRow) => s2(dig(s.data,"timetable.student_info.name")||dig(s.data,"attendance.student_info.name")||s.netid), []);
  const getDept    = useCallback((s: StudentRow) => s2(dig(s.data,"timetable.student_info.department")||dig(s.data,"attendance.student_info.department")||"—"), []);
  const getProgram = useCallback((s: StudentRow) => s2(dig(s.data,"timetable.student_info.program")||dig(s.data,"attendance.student_info.program")||"—"), []);
  const getSem     = useCallback((s: StudentRow) => s2(dig(s.data,"timetable.student_info.semester")||dig(s.data,"attendance.student_info.semester")||"—"), []);
  const getRegNo   = useCallback((s: StudentRow) => s2(dig(s.data,"timetable.student_info.registration_number")||dig(s.data,"attendance.student_info.registration_number")||"—"), []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return students.filter((s) => {
      const matchQ = !q || [getName(s),getDept(s),getProgram(s),getRegNo(s),s.netid,s.domain].some((v) => v.toLowerCase().includes(q));
      const matchA = avFilter === "all" || s.avail === avFilter;
      const matchD = domainFilter === "all" || s.domainBucket === domainFilter;
      return matchQ && matchA && matchD;
    });
  }, [students, search, avFilter, domainFilter, getName, getDept, getProgram, getRegNo]);

  const totalPages  = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const paginated   = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const availCount  = students.filter((s) => s.avail === "available").length;
  const busyCount   = students.filter((s) => s.avail === "busy").length;
  const filterActive = avFilter !== "all" || domainFilter !== "all";

  const handleExport = () => {
    setExportPulse(true);
    setTimeout(() => setExportPulse(false), 600);
    const rows = filtered.map((s) => [getName(s), getRegNo(s), getDept(s), getProgram(s), getSem(s), s.domain, s.avail]);
    const csv  = [["Name","Reg No","Department","Program","Semester","Domain","Status"], ...rows].map((r) => r.join(",")).join("\n");
    Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })),
      download: "icebrkr_students.csv",
    }).click();
  };

  function FilterContent() {
    return (
      <>
        <div style={{ marginBottom:16 }}>
          <p className="ib-sb-eyebrow">Student Directory</p>
          <p style={{ margin:0, fontSize:14, fontWeight:600, color:"#17313f", letterSpacing:"-0.03em", lineHeight:1.3 }}>Filters</p>
          {filterActive && (
            <button onClick={() => { setAvFilter("all"); setDomainFilter("all"); setPage(1); }}
              style={{ marginTop:6, padding:0, border:"none", background:"none", fontSize:11, color:"#D00026", fontWeight:700, cursor:"pointer", fontFamily:"'Lexend',sans-serif" }}>
              Clear all
            </button>
          )}
        </div>

        <p className="ib-sb-section-title">Domain</p>
        <div style={{ display:"flex", flexDirection:"column", gap:2, marginBottom:16 }}>
          {([
            { val:"all",       label:"All Domains", color:"#285b6c" },
            { val:"Technical", label:"Technical",   color:"#285b6c" },
            { val:"HR",        label:"HR",          color:"#27BD66" },
            { val:"Marketing", label:"Marketing",   color:"#8b5cf6" },
          ] as { val: DomainFilter; label: string; color: string }[]).map(({ val, label, color }) => {
            const a = domainFilter === val;
            return (
              <label key={val} className="ib-radio" onClick={() => { setDomainFilter(val); setPage(1); }}
                style={{ background:a?`${color}10`:"transparent", border:a?`1px solid ${color}28`:"1px solid transparent" }}>
                <span className="ib-dot" style={{ border:a?`4px solid ${color}`:"1.5px solid #c8d8de" }} />
                <span style={{ fontSize:12, fontWeight:a?700:500, color:a?color:"#2d4a55" }}>{label}</span>
              </label>
            );
          })}
        </div>

        <div style={{ height:1, background:"#edf1f4", margin:"0 0 14px" }} />

        <p className="ib-sb-section-title">Availability</p>
        <div style={{ display:"flex", flexDirection:"column", gap:2, marginBottom:16 }}>
          {([
            { val:"all",      label:"All Students", color:"#285b6c" },
            { val:"available",label:"Available",    color:"#1f7a45" },
            { val:"in_class", label:"In Class",     color:"#b0442f" },
            { val:"busy",     label:"Busy",         color:"#92400e" },
          ] as { val: "all" | AvailStatus; label: string; color: string }[]).map(({ val, label, color }) => {
            const a = avFilter === val;
            return (
              <label key={val} className="ib-radio" onClick={() => { setAvFilter(val); setPage(1); }}
                style={{ background:a?`${color}10`:"transparent", border:a?`1px solid ${color}28`:"1px solid transparent" }}>
                <span className="ib-dot" style={{ border:a?`4px solid ${color}`:"1.5px solid #c8d8de" }} />
                <span style={{ fontSize:12, fontWeight:a?700:500, color:a?color:"#2d4a55" }}>{label}</span>
              </label>
            );
          })}
        </div>

        <div style={{ height:1, background:"#edf1f4", margin:"0 0 14px" }} />

        <div style={{ background:"#f7fafb", borderRadius:14, padding:12, border:"1px solid #e4edf1" }}>
          <p style={{ fontSize:8.5, fontWeight:700, color:"#17313f", textTransform:"uppercase", letterSpacing:".14em", margin:"0 0 2px" }}>Export</p>
          <p style={{ fontSize:11, color:"#94aab5", lineHeight:1.6, margin:"0 0 8px" }}>Download filtered records as CSV.</p>
          <button onClick={handleExport} className="ib-expbtn"
            style={{ background:exportPulse?"linear-gradient(135deg,#173f4e,#1e5c6e)":"linear-gradient(135deg,#285b6c,#3a8fa8)" }}>
            <svg width="11" height="11" viewBox="0 0 13 13" fill="none">
              <path d="M6.5 1v7M4 5.5l2.5 2.5 2.5-2.5M2 10v1.5a1 1 0 001 1h7a1 1 0 001-1V10" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Export {filtered.length} records
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <style>{CSS}</style>
      <div className="ib-page" style={{ display:"flex", flexDirection:"column", gap:12 }}>

        {/* Stats */}
        <div className="ib-stats">
          {[
            {
              label:"Total Students", value:loading?"…":students.length, sub:"Registered",
              bg:"linear-gradient(135deg,#1e5c6e,#3a8fa8)", sh:"#285b6c", d:"0s",
              icon:<svg width="17" height="17" viewBox="0 0 22 22" fill="none"><path d="M11 10a4 4 0 100-8 4 4 0 000 8zm-7 10a7 7 0 0114 0H4z" fill="rgba(255,255,255,0.9)"/></svg>,
            },
            {
              label:"Available Now", value:loading?"…":availCount, sub:"Free right now",
              bg:"linear-gradient(135deg,#1a6b45,#2d9e6b)", sh:"#1a6b45", d:"0.06s",
              icon:<svg width="17" height="17" viewBox="0 0 22 22" fill="none"><circle cx="11" cy="11" r="9" stroke="rgba(255,255,255,0.9)" strokeWidth="1.5"/><path d="M7 11l3 3 5-5" stroke="rgba(255,255,255,0.9)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>,
            },
            {
              label:"Busy", value:loading?"…":busyCount, sub:"Marked unavailable",
              bg:"linear-gradient(135deg,#92400e,#d97706)", sh:"#92400e", d:"0.12s",
              icon:<svg width="17" height="17" viewBox="0 0 22 22" fill="none"><circle cx="11" cy="11" r="9" stroke="rgba(255,255,255,0.9)" strokeWidth="1.5"/><path d="M8 8l6 6M14 8l-6 6" stroke="rgba(255,255,255,0.9)" strokeWidth="2" strokeLinecap="round"/></svg>,
            },
          ].map((st) => (
            <div key={st.label} className="ib-stat"
              style={{ background:st.bg, boxShadow:`0 6px 20px ${st.sh}44`, animation:`ibFadeUp .35s ${st.d} both ease` }}>
              <div className="ib-stat-ico">{st.icon}</div>
              <div style={{ minWidth:0, flex:1, overflow:"hidden" }}>
                <div className="ib-sl">{st.label}</div>
                <div className="ib-sv">{st.value}</div>
                <div className="ib-ss">{st.sub}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Mobile filter bar */}
        <div className="ib-mf">
          <div className="ib-mf-head" onClick={() => setMfOpen((o) => !o)}>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                <path d="M2 4h12M4 8h8M6 12h4" stroke="#285b6c" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
              <span style={{ fontSize:13, fontWeight:700, color:"#17313f", fontFamily:"'Lexend',sans-serif" }}>
                Filters{filterActive && <span style={{ marginLeft:6, fontSize:11, color:"#285b6c", fontWeight:600 }}> · Active</span>}
              </span>
            </div>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              {filterActive && (
                <button onClick={(e) => { e.stopPropagation(); setAvFilter("all"); setDomainFilter("all"); setPage(1); }}
                  style={{ border:"none", background:"none", fontSize:11, color:"#D00026", fontWeight:700, cursor:"pointer", fontFamily:"'Lexend',sans-serif" }}>
                  Clear
                </button>
              )}
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none"
                style={{ transform:mfOpen?"rotate(180deg)":"none", transition:"transform .2s" }}>
                <path d="M2 4l5 5 5-5" stroke="#94aab5" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
          </div>
          {mfOpen && (
            <div className="ib-mf-body">
              <p className="ib-sb-section-title" style={{ paddingTop:10 }}>Availability</p>
              <div className="ib-chips">
                {([
                  { val:"all",      label:"All",       cls:"ib-chip-av" },
                  { val:"available",label:"Available", cls:"ib-chip-ok" },
                  { val:"in_class", label:"In Class",  cls:"ib-chip-cls" },
                  { val:"busy",     label:"Busy",      cls:"ib-chip-bsy" },
                ] as { val:"all"|AvailStatus; label:string; cls:string }[]).map(({ val, label, cls }) => (
                  <button key={val} className={`ib-chip${avFilter === val ? " " + cls : ""}`}
                    onClick={() => { setAvFilter(val); setPage(1); }}>
                    {label}
                  </button>
                ))}
              </div>
              <p className="ib-sb-section-title" style={{ marginTop:12 }}>Domain</p>
              <div className="ib-chips">
                {(["all","Technical","HR","Marketing"] as DomainFilter[]).map((val) => (
                  <button key={val} className={`ib-chip${domainFilter === val ? " ib-chip-dom" : ""}`}
                    onClick={() => { setDomainFilter(val); setPage(1); }}>
                    {val === "all" ? "All Domains" : val}
                  </button>
                ))}
              </div>
              <div style={{ marginTop:12 }}>
                <button onClick={handleExport} className="ib-expbtn">
                  <svg width="11" height="11" viewBox="0 0 13 13" fill="none">
                    <path d="M6.5 1v7M4 5.5l2.5 2.5 2.5-2.5M2 10v1.5a1 1 0 001 1h7a1 1 0 001-1V10" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                  Export {filtered.length} records
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Main layout */}
        <div className="ib-layout">
          <div className="ib-sb"><FilterContent /></div>

          <div className="ib-panel">
            {/* Toolbar */}
            <div className="ib-toolbar">
              <div>
                <p style={{ margin:"0 0 3px", fontSize:9, fontWeight:700, color:"#94aab5", textTransform:"uppercase", letterSpacing:".16em" }}>
                  Admin / Student Directory
                </p>
                <h2 style={{ margin:0, fontSize:17, fontWeight:600, color:"#17313f", letterSpacing:"-0.04em", lineHeight:1.1 }}>
                  Student directory
                </h2>
                <p style={{ margin:"3px 0 0", fontSize:11, color:"#94aab5", fontFamily:"'Lexend',sans-serif" }}>
                  {loading ? "Loading…" : filtered.length === 0 ? "No students match your filters"
                    : `Showing ${Math.min((page-1)*PER_PAGE+1, filtered.length)}–${Math.min(page*PER_PAGE, filtered.length)} of ${filtered.length} students`}
                </p>
              </div>

              <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                <span style={{ display:"inline-flex", alignItems:"center", gap:6, borderRadius:999, border:"1px solid #e4edf1", background:"#f7fafb", padding:"5px 12px", fontSize:12, fontWeight:500, color:"#17313f", whiteSpace:"nowrap" }}>
  <span style={{ width:6, height:6, background:"#27BD66", borderRadius:"50%", animation:"ibPulse 2s infinite" }} />
  {currentTime ? `Live · ${formatTime(currentTime)}` : "Live"}
</span>
                <div style={{ position:"relative", flex:"0 1 180px", minWidth:110 }}>
                  <svg width="11" height="11" viewBox="0 0 14 14" fill="none"
                    style={{ position:"absolute", left:10, top:"50%", transform:"translateY(-50%)", color:"#94aab5", pointerEvents:"none" }}>
                    <circle cx="6" cy="6" r="4" stroke="currentColor" strokeWidth="1.4"/>
                    <path d="M9 9l3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
                  </svg>
                  <input type="text" placeholder="Search…" value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    className="ib-search" />
                </div>
                <button className="ib-refreshbtn" onClick={() => load(true)} title="Refresh data">
                  <RefreshCw size={13} strokeWidth={2.2} className={refreshing ? "ib-spin" : ""} style={{ display:"block" }} />
                </button>
              </div>
            </div>

            {error && (
              <div style={{ padding:"14px 20px", background:"#fdf1ed", borderBottom:"1px solid #f1d2ca" }}>
                <p style={{ margin:0, fontSize:12, color:"#b0442f", fontFamily:"'Lexend',sans-serif", fontWeight:600 }}>⚠ {error}</p>
              </div>
            )}

            {/* Scrollable table */}
            <div ref={tscrollRef} className="ib-tscroll">
              <table>
                <thead>
                  <tr style={{ background:"#f7fafb" }}>
                    <th style={{ width:4, padding:0 }} />
                    {["Student","Reg No","Domain","Program / Sem","Status"].map((col) => (
                      <th key={col} style={{ padding:"10px 16px", textAlign:"left", fontSize:8.5, fontFamily:"'Lexend',sans-serif", fontWeight:700, color:"#94aab5", textTransform:"uppercase", letterSpacing:".16em", borderBottom:"1px solid #f0f5f7", whiteSpace:"nowrap" }}>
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
                        <tr><td colSpan={6} style={{ padding:48, textAlign:"center" }}>
                          <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:8 }}>
                            <svg width="34" height="34" viewBox="0 0 40 40" fill="none">
                              <circle cx="20" cy="20" r="17" stroke="#e4edf1" strokeWidth="2"/>
                              <path d="M14 20h12M20 14v12" stroke="#c8d8de" strokeWidth="2" strokeLinecap="round"/>
                            </svg>
                            <p style={{ margin:0, fontSize:13, color:"#94aab5", fontFamily:"'Lexend',sans-serif", fontWeight:500 }}>No students match your filters</p>
                          </div>
                        </td></tr>
                      )
                      : paginated.map((s, idx) => {
                        const name = getName(s);
                        const prog = getProgram(s);
                        const sem  = getSem(s);
                        const reg  = getRegNo(s);
                        const ds   = domainStyle(s.domainBucket);
                        const isLast = idx === paginated.length - 1;
                        return (
                          <tr key={s.id} className="ib-row" onClick={() => setSelected(s)}
                            style={{ borderBottom:isLast?"none":"1px solid #f0f5f7", position:"relative", animation:`ibRowIn .22s ${idx*.03}s both ease` }}>
                            <td style={{ padding:0, width:4, position:"relative" }}><span className="ib-accent"/></td>

                            {/* Student */}
                            <td style={{ padding:"12px 16px", whiteSpace:"nowrap" }}>
                              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                                <div style={{ width:34, height:34, borderRadius:"50%", background:avatarGrad(name), flexShrink:0, display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontSize:11, fontWeight:700, fontFamily:"'Lexend',sans-serif", boxShadow:"0 2px 7px rgba(0,0,0,.13)" }}>
                                  {initials(name)}
                                </div>
                                <span style={{ fontSize:13, fontWeight:600, color:"#17313f", letterSpacing:"-0.02em" }}>{name}</span>
                              </div>
                            </td>

                            {/* Reg No */}
                            <td style={{ padding:"12px 16px", whiteSpace:"nowrap" }}>
                              <span style={{ fontSize:12, color:"#6e8d9a", fontWeight:500, fontFamily:"'Lexend',sans-serif", letterSpacing:".02em" }}>{reg}</span>
                            </td>

                            {/* Domain */}
                            <td style={{ padding:"12px 16px", whiteSpace:"nowrap" }}>
                              {ds ? (
                                <span style={{ display:"inline-flex", alignItems:"center", gap:5, fontSize:11, fontWeight:700, color:ds.text, background:ds.bg, borderRadius:999, padding:"3px 10px" }}>
                                  <span style={{ width:5, height:5, borderRadius:"50%", background:ds.dot, flexShrink:0 }}/>
                                  {s.domain !== "—" ? s.domain : s.domainBucket}
                                </span>
                              ) : (
                                <span style={{ fontSize:12, color:"#94aab5" }}>—</span>
                              )}
                            </td>

                            {/* Program / Sem */}
                            <td style={{ padding:"12px 16px", whiteSpace:"nowrap" }}>
                              <span style={{ fontSize:12.5, color:"#2d4a55", fontFamily:"'Lexend',sans-serif", letterSpacing:"-0.01em" }}>{prog}</span>
                              {sem !== "—" && <span style={{ marginLeft:5, fontSize:11, color:"#94aab5" }}>· Sem {sem}</span>}
                            </td>

                            {/* Status */}
                            <td style={{ padding:"12px 16px", whiteSpace:"nowrap" }}>
                              <StatusBadge avail={s.avail} />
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
              <div className="ib-pgbar">
                <span style={{ fontSize:11, color:"#94aab5", fontFamily:"'Lexend',sans-serif" }}>
                  Page {page} of {totalPages}
                </span>
                <div style={{ display:"flex", gap:3, flexWrap:"wrap" }}>
                  <button className="ib-pgbtn" disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                    <svg width="8" height="8" viewBox="0 0 11 11" fill="none"><path d="M7 2L3.5 5.5 7 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  </button>
                  {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => i + 1).map((p) => (
                    <button key={p} className={`ib-pgbtn${p === page ? " on" : ""}`} onClick={() => setPage(p)}>{p}</button>
                  ))}
                  <button className="ib-pgbtn" disabled={page === totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                    <svg width="8" height="8" viewBox="0 0 11 11" fill="none"><path d="M4 2l3.5 3.5L4 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {selected && "netid" in selected && (
        <ProfileModal student={selected} onClose={() => setSelected(null)} />
      )}
    </>
  );
}