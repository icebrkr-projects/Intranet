/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  extractAcademicDayStatusRows,
  getAcademicDayStatus,
  type AcademicDayStatus,
} from "@/lib/academic-calendar";
import { supabase } from "@/lib/supabase";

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
    if (!activeSlot) return "available";
    const hasClass = courses.some((c: any) => {
      const raw = normalizeSlot(c.slot ?? "");
      const active = normalizeSlot(activeSlot);
      return raw === active || raw.startsWith(active) || active.startsWith(raw.replace(/-+$/, ""));
    });
    return hasClass ? "not_available" : "available";
  } catch { return "available"; }
}

function dig(obj: any, path: string, fallback: any = "") {
  return path.split(".").reduce((o: any, k: string) => (o != null ? o[k] : undefined), obj) ?? fallback;
}
function initials(name: string) {
  return name.split(" ").slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");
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

  *, *::before, *::after { box-sizing: border-box; }

  /* ── root containment: nothing bleeds past the page width ── */
  .ib-page {
    font-family: 'Lexend', sans-serif;
    width: 100%;
    max-width: 100%;
    overflow-x: hidden;
  }

  @keyframes ibFadeUp {
    from { opacity:0; transform:translateY(12px); }
    to   { opacity:1; transform:translateY(0); }
  }
  @keyframes ibModalIn {
    from { opacity:0; transform:scale(0.94) translateY(20px); }
    to   { opacity:1; transform:scale(1) translateY(0); }
  }
  @keyframes ibBackdropIn { from{opacity:0}to{opacity:1} }
  @keyframes ibRowIn {
    from { opacity:0; transform:translateX(-6px); }
    to   { opacity:1; transform:translateX(0); }
  }
  @keyframes ibShimmer {
    0%{background-position:-400px 0}
    100%{background-position:400px 0}
  }
  @keyframes ibPulse {
    0%,100%{box-shadow:0 0 0 0 rgba(39,189,102,0.4)}
    50%{box-shadow:0 0 0 5px rgba(39,189,102,0)}
  }

  /* ── Stats: always 3 columns on tablet+, 2+1 on tiny phones ── */
  .ib-stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    width: 100%;
  }
  .ib-stat {
    border-radius: 14px;
    padding: 12px 14px;
    display: flex;
    align-items: center;
    gap: 10px;
    transition: transform .2s;
    min-width: 0;        /* ← lets flex children shrink */
    overflow: hidden;
  }
  .ib-stat:hover { transform: translateY(-2px); }
  .ib-stat-ico {
    width: 38px; height: 38px; border-radius: 9px;
    background: rgba(255,255,255,0.13);
    display: flex; align-items:center; justify-content:center; flex-shrink:0;
  }
  .ib-sv {
    font-size: 22px; font-weight: 800; color:#fff;
    letter-spacing: -0.04em; line-height:1; margin:2px 0;
    white-space: nowrap;
  }
  .ib-sl {
    font-size: 7.5px; font-weight:700; color:rgba(255,255,255,0.65);
    text-transform:uppercase; letter-spacing:.14em;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .ib-ss { font-size: 9px; color:rgba(255,255,255,0.5); white-space:nowrap; }

  /* ── Layout ── */
  .ib-layout {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    width: 100%;
    min-width: 0;
  }

  /* ── Desktop sidebar ── */
  .ib-sb {
    width: 210px;
    flex-shrink: 0;
    background: #fff;
    border-radius: 16px;
    border: 1px solid #e4edf1;
    box-shadow: 0 6px 20px rgba(21,67,91,.07);
    position: sticky;
    top: 16px;
    padding: 14px;
    animation: ibFadeUp .35s .1s both ease;
  }
  .ib-sb-section-title {
    font-size:7.5px; font-weight:700; color:#94aab5;
    text-transform:uppercase; letter-spacing:.15em; margin-bottom:5px;
  }
  .ib-radio {
    display:flex; align-items:center; gap:7px; cursor:pointer;
    padding:4px 6px; border-radius:7px;
    border:1px solid transparent; transition:all .1s;
  }
  .ib-radio:hover { transform: translateX(2px); }
  .ib-dot {
    width:13px; height:13px; border-radius:50%; flex-shrink:0;
    background:#fff;
  }

  /* ── Mobile filter bar ── */
  .ib-mf {
    display: none;
    background:#fff; border-radius:12px;
    border:1px solid #e4edf1;
    box-shadow:0 4px 12px rgba(21,67,91,.06);
    overflow:hidden;
    width: 100%;
  }
  .ib-mf-head {
    display:flex; align-items:center; justify-content:space-between;
    padding:11px 13px; cursor:pointer; user-select:none;
  }
  .ib-mf-body { padding:0 13px 13px; border-top:1px solid #f0f5f7; }
  .ib-chips { display:flex; gap:5px; flex-wrap:wrap; padding-top:10px; }
  .ib-chip {
    padding:4px 10px; border-radius:999px; font-size:11px;
    font-weight:600; cursor:pointer;
    border:1.5px solid #e4edf1; background:#fff; color:#2d4a55;
    transition:all .12s; font-family:'Lexend',sans-serif;
  }
  .ib-chip-av  { background:rgba(40,91,108,.1);  border-color:#285b6c44; color:#285b6c; }
  .ib-chip-ok  { background:rgba(39,189,102,.1); border-color:#27BD6644; color:#1D7942; }
  .ib-chip-no  { background:rgba(208,0,38,.07);  border-color:#D0002644; color:#A8001E; }
  .ib-chip-dom { background:rgba(40,91,108,.1);  border-color:#285b6c44; color:#285b6c; }

  /* ── Table panel ── */
  .ib-panel {
    flex: 1;
    min-width: 0;
    background: #fff;
    border-radius: 16px;
    border: 1px solid #e4edf1;
    box-shadow: 0 6px 20px rgba(21,67,91,.07);
    display: flex;
    flex-direction: column;
    animation: ibFadeUp .35s .15s both ease;
    overflow: hidden;
  }
  .ib-toolbar {
    padding: 12px 16px;
    border-bottom: 1px solid #f0f5f7;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-shrink: 0;
    flex-wrap: wrap;
  }

  /* ── THE KEY: only the table scrolls horizontally ── */
.ib-tscroll {
  width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-x: contain;
  cursor: grab;
}
.ib-tscroll:active {
  cursor: grabbing;
}
  .ib-tscroll table {
    width: 100%;
    min-width: 540px;
    border-collapse: collapse;
  }

  .ib-row { transition:background .1s; cursor:pointer; }
  .ib-row:hover { background:rgba(40,91,108,.04) !important; }
  .ib-row:hover .ib-accent { opacity:1; transform:scaleY(1); }
  .ib-accent {
    position:absolute; left:0; top:10%; height:80%;
    width:3px; border-radius:0 3px 3px 0;
    background:linear-gradient(180deg,#285b6c,#49a6d9);
    opacity:0; transform:scaleY(.4);
    transition:opacity .1s, transform .1s;
  }

  .ib-pulse { animation:ibPulse 2s infinite; border-radius:50%; }

  .ib-skeleton {
    height:11px; border-radius:5px;
    background:linear-gradient(90deg,#e8edf0 25%,#f3f7f9 50%,#e8edf0 75%);
    background-size:400px 100%;
    animation:ibShimmer 1.4s infinite linear;
  }

  .ib-search {
    padding:6px 11px 6px 30px;
    border:1px solid #e4edf1; border-radius:999px;
    font-size:11px; font-family:'Lexend',sans-serif;
    color:#17313f; background:#f7fafb; outline:none;
    transition:border .12s, box-shadow .12s; width:100%;
  }
  .ib-search:focus { border-color:#285b6c; box-shadow:0 0 0 3px rgba(40,91,108,.1); }

  .ib-expbtn {
    width:100%; padding:7px 0; border-radius:9px; border:none;
    background:linear-gradient(135deg,#285b6c,#3a8fa8);
    color:#fff; font-size:11px; font-weight:700; cursor:pointer;
    display:flex; align-items:center; justify-content:center; gap:5px;
    box-shadow:0 4px 12px rgba(40,91,108,.28);
    font-family:'Lexend',sans-serif; transition:all .15s;
  }
  .ib-expbtn:active { transform:scale(.97); }

  .ib-pgbar {
    padding:9px 16px; border-top:1px solid #f0f5f7;
    display:flex; align-items:center; justify-content:space-between;
    flex-wrap:wrap; gap:5px; flex-shrink:0;
  }
  .ib-pgbtn {
    width:27px; height:27px; border-radius:6px;
    border:1px solid #e4edf1; background:#fff;
    display:flex; align-items:center; justify-content:center;
    cursor:pointer; color:#17313f; transition:all .12s;
    font-size:11px; font-family:'Lexend',sans-serif;
  }
  .ib-pgbtn.on {
    background:linear-gradient(135deg,#285b6c,#3a8fa8);
    border:none; color:#fff; font-weight:700;
    box-shadow:0 3px 8px rgba(40,91,108,.28);
  }
  .ib-pgbtn:disabled { opacity:.3; cursor:not-allowed; }

  /* ── Modal ── */
  .ib-bd {
    position:fixed; inset:0; z-index:1000;
    background:rgba(15,40,52,.6); backdrop-filter:blur(8px);
    display:flex; align-items:center; justify-content:flex-end;
    padding:16px;
    animation:ibBackdropIn .18s ease forwards;
  }
  .ib-mc {
    width:460px; max-height:92vh; overflow-y:auto;
    background:#fff; border-radius:20px;
    box-shadow:0 32px 80px rgba(15,40,52,.24);
    font-family:'Lexend',sans-serif;
    animation:ibModalIn .26s cubic-bezier(.34,1.4,.64,1) forwards;
  }
  .ib-xbtn {
    position:absolute; top:11px; right:11px;
    width:30px; height:30px; border-radius:50%;
    border:none; background:rgba(255,255,255,.12);
    color:#fff; font-size:16px; font-weight:600;
    display:flex; align-items:center; justify-content:center;
    cursor:pointer; transition:transform .18s, background .18s;
  }
  .ib-xbtn:hover { transform:rotate(90deg) scale(1.1); background:rgba(208,0,38,.18) !important; }
  

  /* ─── RESPONSIVE ─── */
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
    .ib-toolbar { padding: 9px 11px; }
    .ib-panel  { border-radius: 12px; }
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
      {[34, 110, 90, 120, 60].map((w, i) => (
        <td key={i} style={{ padding: "12px 14px" }}>
          <div className="ib-skeleton" style={{ width: w }} />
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
  const faRaw    = dig(d, "timetable.advisors.faculty_advisor");
  const faName   = s2(faRaw?.name || faRaw || "—");
  const faEmail  = s2(faRaw?.email || "—");
  const faPhone  = s2(faRaw?.phone || "—");

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const fields = [
    { label: "Department",     value: dept },
    { label: "Program",        value: program },
    { label: "Semester",       value: semester !== "—" ? `Sem ${semester}` : "—" },
    { label: "Batch",          value: batch },
    { label: "Specialization", value: spec },
    { label: "Mobile",         value: mobile },
  ];

  return (
    <div className="ib-bd" onClick={onClose}>
      <div className="ib-mc" onClick={(e) => e.stopPropagation()}>
        <div style={{
          background: "linear-gradient(135deg,#173f4e 0%,#285b6c 100%)",
          padding: "20px 20px 16px", borderRadius: "20px 20px 0 0", position: "relative",
        }}>
          <button onClick={onClose} className="ib-xbtn">×</button>
          <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
            <div style={{
              width: 50, height: 50, borderRadius: "50%",
              background: avatarGrad(name),
              display: "flex", alignItems: "center", justifyContent: "center",
              color: "#fff", fontSize: 17, fontWeight: 700,
              border: "2px solid rgba(255,255,255,.25)", flexShrink: 0,
            }}>{initials(name)}</div>
            <div>
              <p style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#fff" }}>{name}</p>
              <p style={{ margin: "2px 0 0", fontSize: 9, color: "rgba(255,255,255,.6)", letterSpacing: ".04em" }}>{regNo}</p>
              <span style={{
                display: "inline-flex", alignItems: "center", gap: 4, marginTop: 5,
                padding: "2px 8px", borderRadius: 999,
                background: student.avail === "available" ? "rgba(39,189,102,.22)" : "rgba(255,255,255,.1)",
                color: student.avail === "available" ? "#8CD8A6" : "rgba(255,255,255,.55)",
                fontSize: 10, fontWeight: 600,
              }}>
                <span className={student.avail === "available" ? "ib-pulse" : ""} style={{
                  width: 5, height: 5, borderRadius: "50%",
                  background: student.avail === "available" ? "#27BD66" : "#6B7280",
                }} />
                {student.avail === "available" ? "Available Now" : "In Class"}
              </span>
            </div>
          </div>
        </div>
        <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7 }}>
            {fields.map(({ label, value }) => (
              <div key={label} style={{ background: "#f7fafb", borderRadius: 9, padding: "8px 11px", border: "1px solid #e4edf1" }}>
                <p style={{ margin: 0, fontSize: 7.5, fontWeight: 700, color: "#94aab5", textTransform: "uppercase", letterSpacing: ".13em" }}>{label}</p>
                <p style={{ margin: "2px 0 0", fontSize: 12, fontWeight: 600, color: "#17313f", wordBreak: "break-word" }}>{value}</p>
              </div>
            ))}
          </div>
          {faName !== "—" && (
            <div style={{ background: "rgba(40,91,108,.05)", borderRadius: 11, padding: "11px 13px", border: "1px solid rgba(40,91,108,.12)" }}>
              <p style={{ margin: "0 0 7px", fontSize: 7.5, fontWeight: 700, color: "#285b6c", textTransform: "uppercase", letterSpacing: ".13em" }}>Faculty Advisor</p>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 9 }}>
                <div style={{ width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(135deg,#285b6c,#49a6d9)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M8 7a3 3 0 100-6 3 3 0 000 6zm-5 8a5 5 0 0110 0H3z" fill="white" fillOpacity=".9" /></svg>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: "#17313f" }}>{faName}</p>
                  {faEmail !== "—" && <p style={{ margin: "2px 0 0", fontSize: 10, color: "#285b6c", wordBreak: "break-all" }}>{faEmail}</p>}
                  {faPhone !== "—" && <p style={{ margin: "2px 0 0", fontSize: 10, color: "#285b6c" }}>{faPhone}</p>}
                </div>
              </div>
            </div>
          )}
          {student.availReason && (
            <div style={{ background: "rgba(208,0,38,.04)", border: "1px solid rgba(208,0,38,.12)", borderRadius: 9, padding: "9px 11px" }}>
              <p style={{ margin: 0, fontSize: 7.5, fontWeight: 700, color: "#A8001E", textTransform: "uppercase", letterSpacing: ".13em" }}>Unavailability Reason</p>
              <p style={{ margin: "3px 0 0", fontSize: 12, color: "#17313f" }}>{student.availReason}</p>
              {student.availEnd && <p style={{ margin: "2px 0 0", fontSize: 10, color: "#94aab5" }}>Until: {student.availEnd}</p>}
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
  const [error, setError]               = useState<string | null>(null);
  const [search, setSearch]             = useState("");
  const [avFilter, setAvFilter]         = useState<"all" | "available" | "not_available">("all");
  const [domainFilter, setDomainFilter] = useState<DomainFilter>("all");
  const [page, setPage]                 = useState(1);
  const [selected, setSelected]         = useState<StudentRow | null>(null);
  const [mfOpen, setMfOpen]             = useState(false);
  const [exportPulse, setExportPulse]   = useState(false);

  const PER_PAGE = 10;

  useEffect(() => {
    async function load() {
      if (!supabase) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const { data: studs, error: sErr } = await supabase.from("students").select("id, netid, data");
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
      } finally { setLoading(false); }
    }
    load();
  }, []);

  const getName    = useCallback((s: StudentRow) => s2(dig(s.data, "timetable.student_info.name") || dig(s.data, "attendance.student_info.name") || s.netid), []);
  const getDept    = useCallback((s: StudentRow) => s2(dig(s.data, "timetable.student_info.department") || dig(s.data, "attendance.student_info.department") || "—"), []);
  const getProgram = useCallback((s: StudentRow) => s2(dig(s.data, "timetable.student_info.program") || dig(s.data, "attendance.student_info.program") || "—"), []);
  const getSem     = useCallback((s: StudentRow) => s2(dig(s.data, "timetable.student_info.semester") || dig(s.data, "attendance.student_info.semester") || "—"), []);
  const getRegNo   = useCallback((s: StudentRow) => s2(dig(s.data, "timetable.student_info.registration_number") || dig(s.data, "attendance.student_info.registration_number") || "—"), []);
  const getDomain  = useCallback((_s: StudentRow): DomainFilter => "Technical", []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return students.filter((s) => {
      const matchQ = !q || [getName(s), getDept(s), getProgram(s), getRegNo(s), s.netid].some((v) => v.toLowerCase().includes(q));
      const matchA = avFilter === "all" || s.avail === avFilter;
      const matchD = domainFilter === "all" || getDomain(s) === domainFilter;
      return matchQ && matchA && matchD;
    });
  }, [students, search, avFilter, domainFilter, getName, getDept, getProgram, getRegNo, getDomain]);

  const totalPages = Math.ceil(filtered.length / PER_PAGE);
  const paginated  = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const availCount = students.filter((s) => s.avail === "available").length;
  const filterActive = avFilter !== "all" || domainFilter !== "all";

  const handleExport = () => {
    setExportPulse(true);
    setTimeout(() => setExportPulse(false), 600);
    const rows = filtered.map((s) => [getName(s), getRegNo(s), getDept(s), getProgram(s), getSem(s), s.avail]);
    const csv = [["Name", "Reg No", "Department", "Program", "Semester", "Status"], ...rows].map((r) => r.join(",")).join("\n");
    const a = Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })),
      download: "icebrkr_students.csv",
    });
    a.click();
  };

  function FilterContent() {
    return (
      <>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <p style={{ fontSize: 9, fontWeight: 800, color: "#17313f", textTransform: "uppercase", letterSpacing: ".16em" }}>Filters</p>
          {filterActive && (
            <button onClick={() => { setAvFilter("all"); setDomainFilter("all"); setPage(1); }}
              style={{ border: "none", background: "none", fontSize: 10, color: "#D00026", fontWeight: 700, cursor: "pointer", fontFamily: "'Lexend',sans-serif" }}>
              Clear all
            </button>
          )}
        </div>
        <p className="ib-sb-section-title">Domain</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 2, marginBottom: 14 }}>
          {([
            { val: "all",       label: "All Domains" },
            { val: "Technical", label: "Technical" },
            { val: "HR",        label: "HR" },
            { val: "Marketing", label: "Marketing" },
          ] as { val: DomainFilter; label: string }[]).map(({ val, label }) => {
            const cs: Record<string, string> = { all: "#285b6c", Technical: "#285b6c", HR: "#27BD66", Marketing: "#8b5cf6" };
            const c = cs[val]; const a = domainFilter === val;
            return (
              <label key={val} className="ib-radio" onClick={() => { setDomainFilter(val); setPage(1); }}
                style={{ background: a ? `${c}12` : "transparent", border: a ? `1px solid ${c}30` : "1px solid transparent" }}>
                <span className="ib-dot" style={{ border: a ? `4px solid ${c}` : "1.5px solid #c8d8de" }} />
                <span style={{ fontSize: 11, fontWeight: a ? 700 : 500, color: a ? c : "#2d4a55" }}>{label}</span>
              </label>
            );
          })}
        </div>
        <div style={{ height: 1, background: "#e4edf1", margin: "0 0 12px" }} />
        <p className="ib-sb-section-title">Availability</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 2, marginBottom: 14 }}>
          {([
            { val: "all",           label: "All Students", color: "#285b6c" },
            { val: "available",     label: "Available",    color: "#27BD66" },
            { val: "not_available", label: "In Class",     color: "#D00026" },
          ] as { val: "all" | "available" | "not_available"; label: string; color: string }[]).map(({ val, label, color }) => {
            const a = avFilter === val;
            return (
              <label key={val} className="ib-radio" onClick={() => { setAvFilter(val); setPage(1); }}
                style={{ background: a ? `${color}12` : "transparent", border: a ? `1px solid ${color}30` : "1px solid transparent" }}>
                <span className="ib-dot" style={{ border: a ? `4px solid ${color}` : "1.5px solid #c8d8de" }} />
                <span style={{ fontSize: 11, fontWeight: a ? 700 : 500, color: a ? color : "#2d4a55" }}>{label}</span>
              </label>
            );
          })}
        </div>
        <div style={{ height: 1, background: "#e4edf1", margin: "0 0 12px" }} />
        <div style={{ background: "#f7fafb", borderRadius: 11, padding: 10, border: "1px solid #e4edf1" }}>
          <p style={{ fontSize: 8, fontWeight: 800, color: "#17313f", textTransform: "uppercase", letterSpacing: ".13em", marginBottom: 2 }}>Export</p>
          <p style={{ fontSize: 10, color: "#94aab5", lineHeight: 1.5, marginBottom: 7 }}>Download filtered records as CSV.</p>
          <button onClick={handleExport} className="ib-expbtn"
            style={{ background: exportPulse ? "linear-gradient(135deg,#173f4e,#1e5c6e)" : "linear-gradient(135deg,#285b6c,#3a8fa8)" }}>
            <svg width="11" height="11" viewBox="0 0 13 13" fill="none">
              <path d="M6.5 1v7M4 5.5l2.5 2.5 2.5-2.5M2 10v1.5a1 1 0 001 1h7a1 1 0 001-1V10" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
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
      <div className="ib-page" style={{ display: "flex", flexDirection: "column", gap: 12 }}>

        {/* Stats */}
        <div className="ib-stats">
          {[
            {
              label: "Total Students", value: loading ? "…" : students.length, sub: "Registered",
              bg: "linear-gradient(135deg,#1e5c6e,#3a8fa8)", sh: "#285b6c", d: "0s",
              icon: <svg width="17" height="17" viewBox="0 0 22 22" fill="none"><path d="M11 10a4 4 0 100-8 4 4 0 000 8zm-7 10a7 7 0 0114 0H4z" fill="rgba(255,255,255,0.9)" /></svg>,
            },
            {
              label: "Available", value: loading ? "…" : availCount, sub: "Free right now",
              bg: "linear-gradient(135deg,#1a6b45,#2d9e6b)", sh: "#1a6b45", d: "0.06s",
              icon: <svg width="17" height="17" viewBox="0 0 22 22" fill="none"><circle cx="11" cy="11" r="9" stroke="rgba(255,255,255,0.9)" strokeWidth="1.5" /><path d="M7 11l3 3 5-5" stroke="rgba(255,255,255,0.9)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
            },
            {
              label: "Slots Free", value: loading ? "…" : availCount, sub: "No class now",
              bg: "linear-gradient(135deg,#173f4e,#285b6c)", sh: "#173f4e", d: "0.12s",
              icon: <svg width="17" height="17" viewBox="0 0 22 22" fill="none"><circle cx="11" cy="11" r="9" stroke="rgba(255,255,255,0.9)" strokeWidth="1.5" /><path d="M11 7v4l2.5 2.5" stroke="rgba(255,255,255,0.9)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
            },
          ].map((st) => (
            <div key={st.label} className="ib-stat"
              style={{ background: st.bg, boxShadow: `0 6px 20px ${st.sh}44`, animationDelay: st.d, animation: `ibFadeUp .35s ${st.d} both ease` }}>
              <div className="ib-stat-ico">{st.icon}</div>
              <div style={{ minWidth: 0, flex: 1, overflow: "hidden" }}>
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
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                <path d="M2 4h12M4 8h8M6 12h4" stroke="#285b6c" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#17313f", fontFamily: "'Lexend',sans-serif" }}>
                Filters{filterActive && <span style={{ marginLeft: 5, fontSize: 10, color: "#285b6c" }}> · Active</span>}
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              {filterActive && (
                <button onClick={(e) => { e.stopPropagation(); setAvFilter("all"); setDomainFilter("all"); setPage(1); }}
                  style={{ border: "none", background: "none", fontSize: 10, color: "#D00026", fontWeight: 700, cursor: "pointer", fontFamily: "'Lexend',sans-serif" }}>
                  Clear
                </button>
              )}
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none"
                style={{ transform: mfOpen ? "rotate(180deg)" : "none", transition: "transform .2s" }}>
                <path d="M2 4l5 5 5-5" stroke="#94aab5" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>
          {mfOpen && (
            <div className="ib-mf-body">
              <p className="ib-sb-section-title" style={{ paddingTop: 10 }}>Availability</p>
              <div className="ib-chips">
                {([
                  { val: "all",           label: "All",       cls: "ib-chip-av" },
                  { val: "available",     label: "Available", cls: "ib-chip-ok" },
                  { val: "not_available", label: "In Class",  cls: "ib-chip-no" },
                ] as { val: "all" | "available" | "not_available"; label: string; cls: string }[]).map(({ val, label, cls }) => (
                  <button key={val} className={`ib-chip${avFilter === val ? " " + cls : ""}`}
                    onClick={() => { setAvFilter(val); setPage(1); }}>
                    {label}
                  </button>
                ))}
              </div>
              <p className="ib-sb-section-title" style={{ marginTop: 10 }}>Domain</p>
              <div className="ib-chips">
                {(["all", "Technical", "HR", "Marketing"] as DomainFilter[]).map((val) => (
                  <button key={val} className={`ib-chip${domainFilter === val ? " ib-chip-dom" : ""}`}
                    onClick={() => { setDomainFilter(val); setPage(1); }}>
                    {val === "all" ? "All" : val}
                  </button>
                ))}
              </div>
              <div style={{ marginTop: 10 }}>
                <button onClick={handleExport} className="ib-expbtn">
                  <svg width="11" height="11" viewBox="0 0 13 13" fill="none">
                    <path d="M6.5 1v7M4 5.5l2.5 2.5 2.5-2.5M2 10v1.5a1 1 0 001 1h7a1 1 0 001-1V10" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Export {filtered.length} records
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Main layout */}
        <div className="ib-layout">

          {/* Desktop Sidebar */}
          <div className="ib-sb"><FilterContent /></div>

          {/* Table panel */}
          <div className="ib-panel">

            {/* Toolbar */}
            <div className="ib-toolbar">
              <div>
                <h2 style={{ fontSize: 13, fontWeight: 800, color: "#17313f", letterSpacing: "-0.02em" }}>Student Directory</h2>
                <p style={{ fontSize: 9, color: "#94aab5", marginTop: 1 }}>
                  {loading ? "Loading…" : filtered.length === 0 ? "No results"
                    : `Showing ${Math.min((page - 1) * PER_PAGE + 1, filtered.length)}–${Math.min(page * PER_PAGE, filtered.length)} of ${filtered.length}`}
                </p>
              </div>
              <div style={{ position: "relative", flex: "0 1 200px", minWidth: 120 }}>
                <svg width="11" height="11" viewBox="0 0 14 14" fill="none"
                  style={{ position: "absolute", left: 9, top: "50%", transform: "translateY(-50%)", color: "#94aab5", pointerEvents: "none" }}>
                  <circle cx="6" cy="6" r="4" stroke="currentColor" strokeWidth="1.4" />
                  <path d="M9 9l3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                </svg>
                <input type="text" placeholder="Search…" value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  className="ib-search" />
              </div>
            </div>

            {error && (
              <div style={{ padding: 18, textAlign: "center", color: "#D00026", fontSize: 12, fontFamily: "'Lexend',sans-serif" }}>⚠ {error}</div>
            )}

            {/* Scrollable table */}
            {/* Scrollable table */}
<div
  className="ib-tscroll"
  onMouseDown={(e) => {
    const el = e.currentTarget;
    const startX = e.pageX - el.offsetLeft;
    const scrollLeft = el.scrollLeft;
    const onMove = (ev: MouseEvent) => {
      const x = ev.pageX - el.offsetLeft;
      el.scrollLeft = scrollLeft - (x - startX);
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }}
>
              <table>
                <thead>
                  <tr style={{ background: "#f7fafb" }}>
                    <th style={{ width: 4, padding: 0 }} />
                    {["Student", "Reg No", "Department", "Program / Sem", "Status"].map((col) => (
                      <th key={col} style={{
                        padding: "8px 13px", textAlign: "left",
                        fontSize: 8, fontFamily: "'Lexend',sans-serif", fontWeight: 800,
                        color: "#94aab5", textTransform: "uppercase", letterSpacing: ".14em",
                        borderBottom: "1px solid #f0f5f7", whiteSpace: "nowrap",
                      }}>{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading
                    ? Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} />)
                    : paginated.length === 0
                      ? (
                        <tr><td colSpan={6} style={{ padding: 36, textAlign: "center" }}>
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
                            <svg width="30" height="30" viewBox="0 0 40 40" fill="none">
                              <circle cx="20" cy="20" r="17" stroke="#e4edf1" strokeWidth="2" />
                              <path d="M14 20h12M20 14v12" stroke="#c8d8de" strokeWidth="2" strokeLinecap="round" />
                            </svg>
                            <p style={{ margin: 0, fontSize: 12, color: "#94aab5", fontFamily: "'Lexend',sans-serif" }}>No students match your filters</p>
                          </div>
                        </td></tr>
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
                          <tr key={s.id} className="ib-row" onClick={() => setSelected(s)}
                            style={{
                              borderBottom: isLast ? "none" : "1px solid #f0f5f7",
                              position: "relative",
                              animation: `ibRowIn .22s ${idx * .03}s both ease`,
                            }}>
                            <td style={{ padding: 0, width: 4, position: "relative" }}>
                              <span className="ib-accent" />
                            </td>
                            {/* Student */}
                            <td style={{ padding: "10px 13px", whiteSpace: "nowrap" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                <div style={{
                                  width: 30, height: 30, borderRadius: "50%",
                                  background: avatarGrad(name), flexShrink: 0,
                                  display: "flex", alignItems: "center", justifyContent: "center",
                                  color: "#fff", fontSize: 10, fontWeight: 700,
                                  fontFamily: "'Lexend',sans-serif",
                                  boxShadow: "0 2px 6px rgba(0,0,0,.12)",
                                }}>{initials(name)}</div>
                                <span style={{ fontSize: 12, fontWeight: 700, color: "#17313f" }}>{name}</span>
                              </div>
                            </td>
                            {/* Reg No */}
                            <td style={{ padding: "10px 13px", whiteSpace: "nowrap" }}>
                              <span style={{ fontSize: 11, color: "#6e8d9a", fontWeight: 500, fontFamily: "'Lexend',sans-serif" }}>{reg}</span>
                            </td>
                            {/* Dept */}
                            <td style={{ padding: "10px 13px", whiteSpace: "nowrap" }}>
                              <span style={{
                                display: "inline-flex", alignItems: "center", gap: 4,
                                fontSize: 10, fontWeight: 700, color: ds.text,
                                background: ds.bg, borderRadius: 999, padding: "2px 8px",
                              }}>
                                <span style={{ width: 4, height: 4, borderRadius: "50%", background: ds.dot, flexShrink: 0 }} />
                                {dept}
                              </span>
                            </td>
                            {/* Program / Sem */}
                            <td style={{ padding: "10px 13px", whiteSpace: "nowrap" }}>
                              <span style={{ fontSize: 11, color: "#2d4a55", fontFamily: "'Lexend',sans-serif" }}>{prog}</span>
                              {sem !== "—" && <span style={{ marginLeft: 4, fontSize: 10, color: "#94aab5" }}>· Sem {sem}</span>}
                            </td>
                            {/* Status */}
                            <td style={{ padding: "10px 13px", whiteSpace: "nowrap" }}>
                              {s.avail === "available" ? (
                                <span style={{
                                  display: "inline-flex", alignItems: "center", gap: 4,
                                  padding: "2px 8px", borderRadius: 999,
                                  background: "rgba(39,189,102,.09)", border: "1px solid rgba(39,189,102,.22)",
                                  color: "#1D7942", fontSize: 10, fontWeight: 700,
                                  fontFamily: "'Lexend',sans-serif",
                                }}>
                                  <span className="ib-pulse" style={{ width: 5, height: 5, background: "#27BD66" }} />
                                  Available
                                </span>
                              ) : (
                                <span style={{
                                  display: "inline-flex", alignItems: "center", gap: 4,
                                  padding: "2px 8px", borderRadius: 999,
                                  background: "rgba(208,0,38,.06)", border: "1px solid rgba(208,0,38,.18)",
                                  color: "#A8001E", fontSize: 10, fontWeight: 700,
                                  fontFamily: "'Lexend',sans-serif",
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
              <div className="ib-pgbar">
                <span style={{ fontSize: 10, color: "#94aab5", fontFamily: "'Lexend',sans-serif" }}>
                  Page {page} of {totalPages}
                </span>
                <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
                  <button className="ib-pgbtn" disabled={page === 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}>
                    <svg width="8" height="8" viewBox="0 0 11 11" fill="none">
                      <path d="M7 2L3.5 5.5 7 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => i + 1).map((p) => (
                    <button key={p} className={`ib-pgbtn${p === page ? " on" : ""}`}
                      onClick={() => setPage(p)}>
                      {p}
                    </button>
                  ))}
                  <button className="ib-pgbtn" disabled={page === totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                    <svg width="8" height="8" viewBox="0 0 11 11" fill="none">
                      <path d="M4 2l3.5 3.5L4 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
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
