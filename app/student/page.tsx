"use client";

import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabase";
import Link from "next/link";

// ─── Types ────────────────────────────────────────────────────────────────────
type AvailStatus = "available" | "not_available" | "manual_unavailable";

// ─── SRM Timetable Grid ───────────────────────────────────────────────────────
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
  1: { 1:"A",2:"A",3:"F",4:"F",5:"G",6:"P6",7:"P7",8:"P8",9:"P9",10:"P10",11:"L11",12:"L12" },
  2: { 1:"P11",2:"P12",3:"P13",4:"P14",5:"P15",6:"B",7:"B",8:"G",9:"G",10:"A",11:"L21",12:"L22" },
  3: { 1:"C",2:"C",3:"A",4:"D",5:"B",6:"P26",7:"P27",8:"P28",9:"P29",10:"P30",11:"L31",12:"L32" },
  4: { 1:"P31",2:"P32",3:"P33",4:"P34",5:"P35",6:"D",7:"D",8:"B",9:"E",10:"C",11:"L41",12:"L42" },
  5: { 1:"E",2:"E",3:"C",4:"F",5:"D",6:"P46",7:"P47",8:"P48",9:"P49",10:"P50",11:"L51",12:"L52" },
};
const BATCH2_GRID: Record<number, Record<number, string>> = {
  1: { 1:"P1",2:"P2",3:"P3",4:"P4",5:"P5",6:"A",7:"A",8:"F",9:"F",10:"G",11:"L11",12:"L12" },
  2: { 1:"B",2:"B",3:"G",4:"G",5:"A",6:"P16",7:"P17",8:"P18",9:"P19",10:"P20",11:"L21",12:"L22" },
  3: { 1:"P21",2:"P22",3:"P23",4:"P24",5:"P25",6:"C",7:"C",8:"A",9:"D",10:"B",11:"L31",12:"L32" },
  4: { 1:"D",2:"D",3:"B",4:"E",5:"C",6:"P36",7:"P37",8:"P38",9:"P39",10:"P40",11:"L41",12:"L42" },
  5: { 1:"P41",2:"P42",3:"P43",4:"P44",5:"P45",6:"E",7:"E",8:"C",9:"F",10:"D",11:"L51",12:"L52" },
};

function minsFromStr(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function nowMins() {
  const n = new Date();
  return n.getHours() * 60 + n.getMinutes();
}

function getActiveSlot(dayOrder: number, batch: string): string | null {
  const grid = batch === "2" ? BATCH2_GRID : BATCH1_GRID;
  const dayGrid = grid[dayOrder];
  if (!dayGrid) return null;
  const cur = nowMins();
  for (const p of PERIODS) {
    if (cur >= minsFromStr(p.start) && cur < minsFromStr(p.end)) {
      return dayGrid[p.period] ?? null;
    }
  }
  return null;
}

function slotMatch(courseSlot: string, activeSlot: string): boolean {
  const c = courseSlot.replace(/\s+/g, "").toUpperCase().replace(/-+$/, "");
  const a = activeSlot.replace(/\s+/g, "").toUpperCase();
  return c === a || c.includes(a) || a.includes(c);
}

function computeTimetableAvail(data: any): AvailStatus {
  try {
    const dayOrder = data?.attendance?.day_order;
    const batch = String(data?.timetable?.student_info?.batch ?? "1");
    const courses: any[] = data?.timetable?.courses ?? [];
    if (!dayOrder || courses.length === 0) return "available";
    const activeSlot = getActiveSlot(Number(dayOrder), batch);
    if (!activeSlot) return "available";
    const hasClass = courses.some((c: any) => slotMatch(c.slot ?? "", activeSlot));
    return hasClass ? "not_available" : "available";
  } catch { return "available"; }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function dig(obj: any, path: string, fallback: any = "") {
  return path.split(".").reduce((o, k) => (o != null ? o[k] : undefined), obj) ?? fallback;
}
function s(v: any): string {
  if (!v) return "—";
  if (typeof v === "object") return v.name || JSON.stringify(v);
  return String(v);
}

function periodState(period: typeof PERIODS[0]): "past" | "ongoing" | "upcoming" {
  const cur = nowMins();
  const st = minsFromStr(period.start);
  const en = minsFromStr(period.end);
  if (cur >= en) return "past";
  if (cur >= st && cur < en) return "ongoing";
  return "upcoming";
}

function fmt12(t: string) {
  const [hh, mm] = t.split(":").map(Number);
  const ampm = hh >= 12 ? "PM" : "AM";
  const h = hh % 12 || 12;
  return `${h}:${mm.toString().padStart(2, "0")} ${ampm}`;
}

// ─── CSS ──────────────────────────────────────────────────────────────────────
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Lexend:wght@300;400;500;600;700;800&display=swap');
  .sp-page * { box-sizing: border-box; }
  .sp-page { font-family: 'Lexend', sans-serif; }

  @keyframes spFadeUp {
    from { opacity:0; transform:translateY(16px); }
    to   { opacity:1; transform:translateY(0); }
  }
  @keyframes spPulse {
    0%,100% { box-shadow:0 0 0 0 rgba(39,189,102,0.45); }
    50%      { box-shadow:0 0 0 6px rgba(39,189,102,0); }
  }
  @keyframes spShimmer {
    0%   { background-position:-400px 0; }
    100% { background-position:400px 0; }
  }
  @keyframes spSpin {
    to { transform: rotate(360deg); }
  }

  .sp-hero { animation: spFadeUp 0.4s ease both; }
  .sp-card { animation: spFadeUp 0.4s ease both; }
  .sp-pulse { animation: spPulse 2s infinite; border-radius:50%; }

  .sp-action-btn {
    transition: transform 0.15s, box-shadow 0.15s;
  }
  .sp-action-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 20px rgba(21,67,91,0.14);
  }

  .sp-edit-field {
    width: 100%;
    border: 1.5px solid #dbe7eb;
    border-radius: 10px;
    padding: 9px 12px;
    font-family: 'Lexend', sans-serif;
    font-size: 13px;
    color: #17313f;
    background: #f8fbfc;
    outline: none;
    transition: border 0.15s, box-shadow 0.15s;
  }
  .sp-edit-field:focus {
    border-color: #285b6c;
    box-shadow: 0 0 0 3px rgba(40,91,108,0.1);
    background: #fff;
  }

  .sp-snapshot-row {
    transition: background 0.12s;
  }
  .sp-snapshot-row:hover {
    background: rgba(40,91,108,0.03) !important;
  }

  .sp-quick-btn {
    transition: all 0.15s;
    cursor: pointer;
  }
  .sp-quick-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 20px rgba(21,67,91,0.12) !important;
  }

  .sp-toast {
    position: fixed;
    bottom: 28px;
    left: 50%;
    transform: translateX(-50%) translateY(0);
    background: #17313f;
    color: #fff;
    padding: 12px 24px;
    border-radius: 999px;
    font-family: 'Lexend', sans-serif;
    font-size: 13px;
    font-weight: 600;
    box-shadow: 0 8px 28px rgba(0,0,0,0.18);
    z-index: 9999;
    animation: spFadeUp 0.2s ease both;
    white-space: nowrap;
  }

  /* Responsive */
  @media (max-width: 1024px) {
    .sp-two-col { grid-template-columns: 1fr !important; }
    .sp-hero-inner { flex-direction: column !important; gap: 16px !important; }
    .sp-advisor-row { flex-direction: column !important; }
  }
  @media (max-width: 600px) {
    .sp-info-grid { grid-template-columns: 1fr !important; }
    .sp-quick-grid { grid-template-columns: 1fr 1fr !important; }
    .sp-hero { padding: 18px !important; border-radius: 14px !important; }
    .sp-card { border-radius: 14px !important; }
    .sp-snapshot-meta { display: none !important; }
    .sp-hero-stats { flex-wrap: wrap !important; gap: 8px !important; }
    .sp-hero-stats > div { flex: 1 1 70px !important; padding: 10px 10px !important; }
  }
`;

// ─── Toast ────────────────────────────────────────────────────────────────────
function Toast({ msg }: { msg: string }) {
  return <div className="sp-toast">✦ {msg}</div>;
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function StudentDashboardPage() {
  const { user } = useAuth();

  const [dbData, setDbData]           = useState<any>(null);
  const [availData, setAvailData]     = useState<any>(null);
  const [loading, setLoading]         = useState(true);
  const [toast, setToast]             = useState<string | null>(null);
  const [now, setNow]                 = useState(new Date());

  // tick every minute to keep snapshot live
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  // ── Fetch student + availability ──────────────────────────────────────────
  useEffect(() => {
    async function load() {
      const netid = user?.timetable?.student_info?.registration_number
        || user?.attendance?.student_info?.registration_number
        || user?.netid;
      if (!netid) { setLoading(false); return; }

      const [{ data: stud }, { data: av }] = await Promise.all([
        supabase.from("students").select("id, netid, data").eq("netid", netid).single(),
        supabase.from("availability").select("data").eq("netid", netid).maybeSingle(),
      ]);
      setDbData(stud);
      setAvailData(av?.data ?? null);
      setLoading(false);
    }
    load();
  }, [user]);

  const data = dbData?.data ?? user;

  // ── Derived student fields ────────────────────────────────────────────────
  const name        = s(dig(data, "timetable.student_info.name") || dig(data, "attendance.student_info.name"));
  const regNo       = s(dig(data, "timetable.student_info.registration_number") || dig(data, "attendance.student_info.registration_number"));
  const dept        = s(dig(data, "timetable.student_info.department") || dig(data, "attendance.student_info.department"));
  const program     = s(dig(data, "timetable.student_info.program") || dig(data, "attendance.student_info.program"));
  const semester    = s(dig(data, "timetable.student_info.semester") || dig(data, "attendance.student_info.semester"));
  const batch       = s(dig(data, "timetable.student_info.batch"));
  const mobile      = s(dig(data, "timetable.student_info.mobile"));
  const spec        = s(dig(data, "attendance.student_info.specialization"));
  const enrollSt    = dig(data, "attendance.student_info.enrollment_status");
  const isVerified  = enrollSt === "true" || enrollSt === true;
  const credits     = s(dig(data, "timetable.total_credits"));
  const overallAtt  = dig(data, "attendance.attendance.overall_attendance");

  const faRaw   = dig(data, "timetable.advisors.faculty_advisor");
  const faName  = s(faRaw?.name || faRaw);
  const faEmail = s(faRaw?.email);
  const faPhone = s(faRaw?.phone);

  const aaRaw   = dig(data, "timetable.advisors.academic_advisor");
  const aaName  = s(aaRaw?.name || aaRaw);
  const aaEmail = s(aaRaw?.email);

  const courses: any[] = dig(data, "timetable.courses") || [];
  const dayOrder = Number(dig(data, "attendance.day_order") || 0);

  // ── Availability logic ────────────────────────────────────────────────────
  const avail: AvailStatus = useMemo(() => {
    // Manual override takes priority
    if (availData?.status === "not_available") {
      const today = new Date();
      const end = availData.endDate ? new Date(availData.endDate) : null;
      if (!end || today <= end) return "manual_unavailable";
    }
    return computeTimetableAvail(data);
  }, [availData, data, now]);

  const availLabel = avail === "available" ? "Available"
    : avail === "not_available" ? "In Class"
    : "Unavailable";
  const availColor = avail === "available" ? "#27BD66"
    : avail === "not_available" ? "#D00026"
    : "#FF8000";
  const availBg = avail === "available" ? "rgba(39,189,102,0.15)"
    : avail === "not_available" ? "rgba(208,0,38,0.15)"
    : "rgba(255,128,0,0.15)";

  // ── Today's schedule ──────────────────────────────────────────────────────
  const todaySchedule = useMemo(() => {
    if (!dayOrder || !courses.length) return [];
    const grid = batch === "2" ? BATCH2_GRID : BATCH1_GRID;
    const dayGrid = grid[dayOrder];
    if (!dayGrid) return [];

    const result: { period: typeof PERIODS[0]; course: any; state: "past"|"ongoing"|"upcoming" }[] = [];
    for (const p of PERIODS) {
      const slot = dayGrid[p.period];
      if (!slot) continue;
      const course = courses.find((c: any) => slotMatch(c.slot ?? "", slot));
      if (course) {
        result.push({ period: p, course, state: periodState(p) });
      }
    }
    // dedupe by course_code + start time
    const seen = new Set<string>();
    return result.filter(r => {
      const key = `${r.course.course_code}-${r.period.start}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [courses, dayOrder, batch, now]);



  const firstInit = name.split(" ").slice(0,2).map((w:string) => w[0]?.toUpperCase() ?? "").join("");

  if (loading) {
    return (
      <>
        <style>{CSS}</style>
        <div className="sp-page" style={{ display:"flex", alignItems:"center", justifyContent:"center", height:300 }}>
          <div style={{ width:36, height:36, borderRadius:"50%", border:"3px solid #dbe7eb", borderTopColor:"#285b6c", animation:"spSpin 0.8s linear infinite" }} />
        </div>
      </>
    );
  }

  return (
    <>
      <style>{CSS}</style>
      {toast && <Toast msg={toast} />}

      <div className="sp-page" style={{ display:"flex", flexDirection:"column", gap:20 }}>

        {/* ── Hero Banner ──────────────────────────────────────────────── */}
        <div
          className="sp-hero"
          style={{
            background: "linear-gradient(135deg,#173f4e 0%,#285b6c 55%,#3a8fa8 100%)",
            borderRadius: 24, padding: "28px 32px",
            position: "relative", overflow: "hidden",
            boxShadow: "0 16px 40px rgba(23,63,78,0.28)",
          }}
        >
          {/* Decorative circles */}
          <div style={{ position:"absolute", top:-40, right:-40, width:220, height:220, borderRadius:"50%", background:"rgba(255,255,255,0.04)", pointerEvents:"none" }} />
          <div style={{ position:"absolute", bottom:-60, right:80, width:160, height:160, borderRadius:"50%", background:"rgba(255,255,255,0.03)", pointerEvents:"none" }} />

          <div className="sp-hero-inner" style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:20, position:"relative" }}>
            <div style={{ display:"flex", alignItems:"center", gap:20, minWidth:0 }}>
              {/* Avatar */}
              <div style={{
                width:72, height:72, borderRadius:"50%", flexShrink:0,
                background:"linear-gradient(135deg,#3a8fa8,#49a6d9)",
                display:"flex", alignItems:"center", justifyContent:"center",
                color:"#fff", fontSize:24, fontWeight:800,
                border:"3px solid rgba(255,255,255,0.25)",
                boxShadow:"0 6px 20px rgba(0,0,0,0.2)",
              }}>
                {firstInit}
              </div>
              <div>
                {/* Availability badge */}
                <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:6 }}>
                  <span style={{
                    display:"inline-flex", alignItems:"center", gap:5,
                    padding:"3px 10px", borderRadius:999,
                    background: availBg,
                    color: availColor,
                    fontSize:11, fontWeight:700, letterSpacing:"0.04em",
                  }}>
                    <span className={avail==="available" ? "sp-pulse" : ""} style={{ width:6, height:6, borderRadius:"50%", background:availColor }} />
                    {availLabel}
                  </span>
                  {isVerified && (
                    <span style={{ display:"inline-flex", alignItems:"center", gap:4, padding:"3px 10px", borderRadius:999, background:"rgba(255,255,255,0.12)", color:"#8CD8A6", fontSize:11, fontWeight:700 }}>
                      <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M2 6l3 3 5-5" stroke="#8CD8A6" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      Verified
                    </span>
                  )}
                </div>
                <h1 style={{ margin:0, fontSize:26, fontWeight:800, color:"#fff", letterSpacing:"-0.03em", lineHeight:1.1 }}>
                  Welcome, {name.split(" ")[0]}
                </h1>
                <p style={{ margin:"6px 0 0", fontSize:13, color:"rgba(255,255,255,0.6)", lineHeight:1.5 }}>
                  Manage your academic profile, track your progress, and connect with your faculty advisors.
                </p>
              </div>
            </div>

            {/* Right stats */}
            <div className="sp-hero-stats" style={{ display:"flex", gap:12, flexShrink:0 }}>
              {[
                
                { label:"Attendance", value: overallAtt ? `${Number(overallAtt).toFixed(0)}%` : "—" },
                { label:"Semester", value: semester !== "—" ? `Sem ${semester}` : "—" },
              ].map(st => (
                <div key={st.label} style={{ textAlign:"center", padding:"12px 18px", background:"rgba(255,255,255,0.08)", borderRadius:14, border:"1px solid rgba(255,255,255,0.1)" }}>
                  <p style={{ margin:0, fontSize:22, fontWeight:800, color:"#fff", letterSpacing:"-0.04em" }}>{st.value}</p>
                  <p style={{ margin:"3px 0 0", fontSize:10, color:"rgba(255,255,255,0.55)", textTransform:"uppercase", letterSpacing:"0.1em" }}>{st.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Two-column layout ─────────────────────────────────────────── */}
        <div className="sp-two-col" style={{ display:"grid", gridTemplateColumns:"1fr 380px", gap:20, alignItems:"start" }}>

          {/* LEFT COLUMN */}
          <div style={{ display:"flex", flexDirection:"column", gap:20 }}>

            {/* Student Info Card */}
            <div
              className="sp-card"
              style={{ background:"#fff", borderRadius:20, border:"1px solid #e4edf1", boxShadow:"0 8px 28px rgba(21,67,91,0.07)", overflow:"hidden", animationDelay:"0.06s" }}
            >
              {/* Card header */}
              <div style={{ padding:"18px 22px 0" }}>
                <p style={{ margin:0, fontSize:9, fontWeight:800, color:"#94aab5", textTransform:"uppercase", letterSpacing:"0.15em" }}>Student Information</p>
                <h2 style={{ margin:"3px 0 0", fontSize:15, fontWeight:800, color:"#17313f" }}>Your Profile</h2>
              </div>

              <div style={{ padding:"16px 22px 22px" }}>
                <div className="sp-info-grid" style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                  {[
                    { label:"Full Name",           value: name },
                    { label:"Registration Number", value: regNo },
                    { label:"Department",          value: dept },

                    { label:"Program",             value: program },
                    { label:"Semester",            value: semester !== "—" ? `Semester ${semester}` : "—" },
                    { label:"Batch",               value: batch },
                    { label:"Specialization",      value: spec },
                    { label:"Mobile",              value: mobile },
                  ].map(f => (
                    <div key={f.label} style={{ background:"#f7fafb", borderRadius:12, padding:"11px 14px", border:"1px solid #e4edf1" }}>
                      <p style={{ margin:0, fontSize:9, fontWeight:700, color:"#94aab5", textTransform:"uppercase", letterSpacing:"0.12em" }}>{f.label}</p>
                      <p style={{ margin:"4px 0 0", fontSize:13, fontWeight:600, color: (f as any).highlight ? "#1D7942" : "#17313f" }}>{f.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Current Week Snapshot */}
            <div
              className="sp-card"
              style={{ background:"#fff", borderRadius:20, border:"1px solid #e4edf1", boxShadow:"0 8px 28px rgba(21,67,91,0.07)", overflow:"hidden", animationDelay:"0.12s" }}
            >
              <div style={{ padding:"18px 22px 0", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                <div>
                  <p style={{ margin:0, fontSize:9, fontWeight:800, color:"#94aab5", textTransform:"uppercase", letterSpacing:"0.15em" }}>Live Schedule</p>
                  <h2 style={{ margin:"3px 0 0", fontSize:15, fontWeight:800, color:"#17313f" }}>
                    Current Week Snapshot
                    {dayOrder > 0 && <span style={{ marginLeft:8, fontSize:11, fontWeight:600, color:"#285b6c", background:"rgba(40,91,108,0.08)", borderRadius:999, padding:"2px 9px" }}>Day Order {dayOrder}</span>}
                  </h2>
                </div>
                <div style={{ fontSize:12, color:"#94aab5", fontWeight:500 }}>
                  {now.toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" })}
                </div>
              </div>

              <div style={{ padding:"14px 22px 20px" }}>
                {!dayOrder || todaySchedule.length === 0 ? (
                  <div style={{ textAlign:"center", padding:"32px 0", color:"#94aab5", fontSize:13 }}>
                    <svg width="36" height="36" viewBox="0 0 40 40" fill="none" style={{ display:"block", margin:"0 auto 10px" }}>
                      <circle cx="20" cy="20" r="17" stroke="#e4edf1" strokeWidth="2"/>
                      <path d="M20 12v8l4 4" stroke="#c8d8de" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    No classes scheduled today
                  </div>
                ) : (
                  <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                    {todaySchedule.map((item, i) => {
                      const isPast    = item.state === "past";
                      const isOngoing = item.state === "ongoing";
                      const isUp      = item.state === "upcoming";
                      const accentColor = isOngoing ? "#285b6c" : isUp ? "#27BD66" : "#94aab5";
                      const bgColor = isOngoing ? "rgba(40,91,108,0.05)" : isUp ? "rgba(39,189,102,0.04)" : "transparent";

                      return (
                        <div
                          key={i}
                          className="sp-snapshot-row"
                          style={{
                            display:"flex", alignItems:"center", gap:14,
                            padding:"12px 14px", borderRadius:12,
                            background: bgColor,
                            border: isOngoing ? "1px solid rgba(40,91,108,0.15)" : "1px solid transparent",
                            opacity: isPast ? 0.5 : 1,
                          }}
                        >
                          {/* Time */}
                          <div style={{ textAlign:"right", flexShrink:0, width:70 }}>
                            <p style={{ margin:0, fontSize:12, fontWeight:700, color: accentColor }}>{fmt12(item.period.start)}</p>
                            <p style={{ margin:"1px 0 0", fontSize:10, color:"#94aab5" }}>{fmt12(item.period.end)}</p>
                          </div>

                          {/* Dot line */}
                          <div style={{ display:"flex", flexDirection:"column", alignItems:"center", flexShrink:0 }}>
                            <div className={isOngoing ? "sp-pulse" : ""} style={{ width:10, height:10, borderRadius:"50%", background: accentColor }} />
                          </div>

                          {/* Course info */}
                          <div style={{ flex:1, minWidth:0 }}>
                            <p style={{ margin:0, fontSize:13, fontWeight:700, color:"#17313f", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                              {item.course.course_title}
                            </p>
                            <div className="sp-snapshot-meta" style={{ display:"flex", gap:12, marginTop:3, flexWrap:"wrap" }}>
                              <span style={{ fontSize:11, color:"#94aab5" }}>{item.course.room_no || "—"}</span>
                              <span style={{ fontSize:11, color:"#94aab5" }}>·</span>
                              <span style={{ fontSize:11, color:"#94aab5", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", maxWidth:180 }}>{item.course.faculty_name}</span>
                            </div>
                          </div>

                          {/* State badge */}
                          {isOngoing && (
                            <span style={{ flexShrink:0, padding:"3px 9px", borderRadius:999, background:"rgba(40,91,108,0.1)", color:"#285b6c", fontSize:10, fontWeight:700, letterSpacing:"0.05em" }}>
                              IN PROGRESS
                            </span>
                          )}
                          {isUp && (
                            <span style={{ flexShrink:0, padding:"3px 9px", borderRadius:999, background:"rgba(39,189,102,0.1)", color:"#1D7942", fontSize:10, fontWeight:700, letterSpacing:"0.05em" }}>
                              UPCOMING
                            </span>
                          )}
                          {isPast && (
                            <span style={{ flexShrink:0, padding:"3px 9px", borderRadius:999, background:"#f7fafb", color:"#94aab5", fontSize:10, fontWeight:700, letterSpacing:"0.05em" }}>
                              DONE
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN */}
          <div style={{ display:"flex", flexDirection:"column", gap:20 }}>

            {/* Faculty Advisor */}
            <div className="sp-card" style={{ background:"#fff", borderRadius:20, border:"1px solid #e4edf1", boxShadow:"0 8px 28px rgba(21,67,91,0.07)", padding:"20px 22px", animationDelay:"0.08s" }}>
              <p style={{ margin:"0 0 14px", fontSize:9, fontWeight:800, color:"#94aab5", textTransform:"uppercase", letterSpacing:"0.15em" }}>Faculty Advisor</p>

              {faName !== "—" ? (
                <div className="sp-advisor-row" style={{ display:"flex", gap:14, alignItems:"flex-start", marginBottom:16 }}>
                  <div style={{ width:54, height:54, borderRadius:"50%", background:"linear-gradient(135deg,#285b6c,#49a6d9)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, color:"#fff", fontSize:18, fontWeight:700 }}>
                    {faName.split(" ").map((w:string)=>w[0]).slice(0,2).join("").toUpperCase()}
                  </div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <p style={{ margin:0, fontSize:14, fontWeight:800, color:"#17313f" }}>{faName}</p>
                    <p style={{ margin:"2px 0 0", fontSize:11, color:"#94aab5" }}>Principal Faculty Advisor</p>
                    {faEmail !== "—" && (
                      <div style={{ display:"flex", alignItems:"center", gap:5, marginTop:8 }}>
                        <div style={{ width:28, height:28, borderRadius:8, background:"rgba(40,91,108,0.08)", display:"flex", alignItems:"center", justifyContent:"center" }}>
                          <svg width="12" height="12" viewBox="0 0 14 14" fill="none"><rect x="1" y="3" width="12" height="8" rx="1.5" stroke="#285b6c" strokeWidth="1.2"/><path d="M1 4l6 4 6-4" stroke="#285b6c" strokeWidth="1.2"/></svg>
                        </div>
                        <span style={{ fontSize:11, color:"#285b6c", fontWeight:600, wordBreak:"break-all" }}>{faEmail}</span>
                      </div>
                    )}
                    {faPhone !== "—" && (
                      <div style={{ display:"flex", alignItems:"center", gap:5, marginTop:6 }}>
                        <div style={{ width:28, height:28, borderRadius:8, background:"rgba(40,91,108,0.08)", display:"flex", alignItems:"center", justifyContent:"center" }}>
                          <svg width="12" height="12" viewBox="0 0 14 14" fill="none"><path d="M3 1h2.5l1 2.5-1.5 1a7 7 0 003.5 3.5l1-1.5 2.5 1V10a1.5 1.5 0 01-1.5 1.5A10.5 10.5 0 011.5 2.5 1.5 1.5 0 013 1z" stroke="#285b6c" strokeWidth="1.1" fill="none"/></svg>
                        </div>
                        <span style={{ fontSize:11, color:"#285b6c", fontWeight:600 }}>{faPhone}</span>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <p style={{ fontSize:13, color:"#94aab5", marginBottom:16 }}>No advisor assigned</p>
              )}

              {/* Schedule Meeting CTA */}
              <button
                onClick={() => showToast("Feature coming soon — Schedule Meeting")}
                className="sp-action-btn"
                style={{ width:"100%", padding:"11px 0", borderRadius:12, border:"none", background:"linear-gradient(135deg,#285b6c,#3a8fa8)", color:"#fff", fontSize:13, fontWeight:700, cursor:"pointer", fontFamily:"'Lexend',sans-serif", boxShadow:"0 6px 16px rgba(40,91,108,0.25)" }}
              >
                Schedule Meeting →
              </button>

              {/* Academic advisor mini row */}
              {aaName !== "—" && (
                <div style={{ marginTop:14, paddingTop:14, borderTop:"1px solid #f0f5f7" }}>
                  <p style={{ margin:"0 0 8px", fontSize:9, fontWeight:700, color:"#94aab5", textTransform:"uppercase", letterSpacing:"0.12em" }}>Academic Advisor</p>
                  <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                    <div style={{ width:34, height:34, borderRadius:"50%", background:"linear-gradient(135deg,#3a8fa8,#49a6d9)", display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontSize:12, fontWeight:700, flexShrink:0 }}>
                      {aaName.split(" ").map((w:string)=>w[0]).slice(0,2).join("").toUpperCase()}
                    </div>
                    <div>
                      <p style={{ margin:0, fontSize:12, fontWeight:700, color:"#17313f" }}>{aaName}</p>
                      {aaEmail !== "—" && <p style={{ margin:"2px 0 0", fontSize:11, color:"#285b6c" }}>{aaEmail}</p>}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Explore Opportunities */}
            <Link
              href="/student/timetable"
              style={{ textDecoration:"none" }}
            >
              <div
                className="sp-card sp-action-btn"
                style={{
                  background:"linear-gradient(135deg,#1a6b45 0%,#2d9e6b 100%)",
                  borderRadius:20, padding:"22px",
                  boxShadow:"0 10px 28px rgba(26,107,69,0.25)",
                  cursor:"pointer", animationDelay:"0.14s",
                  position:"relative", overflow:"hidden",
                }}
              >
                <div style={{ position:"absolute", top:-20, right:-20, width:100, height:100, borderRadius:"50%", background:"rgba(255,255,255,0.06)", pointerEvents:"none" }} />
                <p style={{ margin:"0 0 6px", fontSize:9, fontWeight:800, color:"rgba(255,255,255,0.6)", textTransform:"uppercase", letterSpacing:"0.15em" }}>Calendar</p>
                <h3 style={{ margin:"0 0 8px", fontSize:17, fontWeight:800, color:"#fff" }}>Explore Opportunities</h3>
                <p style={{ margin:"0 0 16px", fontSize:12, color:"rgba(255,255,255,0.65)", lineHeight:1.5 }}>
                  Discover upcoming student networking events and internship fairs.
                </p>
                <span style={{ display:"inline-flex", alignItems:"center", gap:5, fontSize:12, fontWeight:700, color:"#8CD8A6" }}>
                  View Calendar →
                </span>
              </div>
            </Link>



          </div>
        </div>
      </div>
    </>
  );
}