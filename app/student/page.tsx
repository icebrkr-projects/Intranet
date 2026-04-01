"use client";
import { useState, useEffect, useMemo, useCallback } from "react";
import { RefreshCw } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabase";

// ─── Types ────────────────────────────────────────────────────────────────────
// Mirrors admin/students page: available | in_class | busy
type AvailStatus = "available" | "in_class" | "busy";

// Shape of a row in public.availability
type AvailRec = {
  status: string;
  start_date: string | null;
  end_date: string | null;
  reason: string | null;
  custom_reason: string | null;
};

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

// ─── Timetable helpers ────────────────────────────────────────────────────────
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
    const [sh, sm] = p.start.split(":").map(Number);
    const [eh, em] = p.end.split(":").map(Number);
    if (cur >= sh * 60 + sm && cur < eh * 60 + em) return dayGrid[p.period] ?? null;
  }
  return null;
}
function slotMatch(courseSlot: string, activeSlot: string): boolean {
  const c = courseSlot.replace(/\s+/g, "").toUpperCase().replace(/-+$/, "");
  const a = activeSlot.replace(/\s+/g, "").toUpperCase();
  return c === a || c.startsWith(a) || a.startsWith(c.replace(/-+$/, ""));
}

// ─── Availability logic (mirrors admin/students/page.tsx exactly) ─────────────
/**
 * Checks the availability table record for this student.
 * Logic: if status = "not_available" AND today falls within [start_date, end_date]
 * (both nullable = open-ended), mark as busy.
 */
function checkBusy(rec: AvailRec | null): { busy: boolean; reason?: string; endDate?: string } {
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
    reason:  rec.custom_reason || rec.reason || undefined,
    endDate: rec.end_date || undefined,
  };
}

/**
 * Final availability resolution — same priority order as admin page:
 * 1. busy  (manual unavailability from availability table, date-range active)
 * 2. in_class (timetable says there's a class right now)
 * 3. available (neither of the above)
 */
function resolveAvailability(
  availRec: AvailRec | null,
  studentData: any,
): { status: AvailStatus; reason?: string; endDate?: string } {
  // 1 — check manual busy flag
  const busyCheck = checkBusy(availRec);
  if (busyCheck.busy) {
    return { status: "busy", reason: busyCheck.reason, endDate: busyCheck.endDate };
  }

  // 2 — check timetable
  try {
    const dayOrder = studentData?.attendance?.day_order;
    const batch    = String(studentData?.timetable?.student_info?.batch ?? "1");
    const courses: any[] = studentData?.timetable?.courses ?? [];
    if (dayOrder && courses.length > 0) {
      const activeSlot = getActiveSlot(Number(dayOrder), batch);
      if (activeSlot) {
        const hasClass = courses.some((c: any) => slotMatch(c.slot ?? "", activeSlot));
        if (hasClass) return { status: "in_class" };
      }
    }
  } catch { /* fall through */ }

  return { status: "available" };
}

// ─── Generic helpers ──────────────────────────────────────────────────────────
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
  const st  = minsFromStr(period.start);
  const en  = minsFromStr(period.end);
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
function fmtRelativeTime(date: Date): string {
  const diff = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diff < 1) return "just now";
  if (diff < 60) return `${diff}m ago`;
  const hrs = Math.floor(diff / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
function attColor(pct: number) {
  return pct >= 85 ? "#27BD66" : pct >= 75 ? "#F59E0B" : "#EF4444";
}
function attBg(pct: number) {
  return pct >= 85 ? "rgba(39,189,102,0.1)" : pct >= 75 ? "rgba(245,158,11,0.1)" : "rgba(239,68,68,0.1)";
}

// ─── CSS ──────────────────────────────────────────────────────────────────────
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Lexend:wght@300;400;500;600;700;800&display=swap');
  .sp-page * { box-sizing: border-box; }
  .sp-page { font-family: 'Lexend', sans-serif; }

  @keyframes spFadeUp   { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
  @keyframes spPulse    { 0%,100%{box-shadow:0 0 0 0 rgba(39,189,102,.45)} 50%{box-shadow:0 0 0 6px rgba(39,189,102,0)} }
  @keyframes spSpin     { to{transform:rotate(360deg)} }
  @keyframes spOngoing  { 0%,100%{opacity:1} 50%{opacity:0.6} }
  @keyframes spRefresh  { to{transform:rotate(360deg)} }

  .sp-hero { animation: spFadeUp .4s ease both; }
  .sp-card { animation: spFadeUp .4s ease both; }
  .sp-pulse { animation: spPulse 2s infinite; border-radius:50%; }
  .sp-ongoing-glow { animation: spOngoing 2.5s ease-in-out infinite; }

  /* ── Refresh button ── */
  .sp-refresh-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 14px;
    border-radius: 999px;
    border: 1px solid rgba(40,91,108,0.2);
    background: #f7fafb;
    color: #285b6c;
    font-family: 'Lexend', sans-serif;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
    transition: all .18s ease;
    letter-spacing: 0.03em;
    white-space: nowrap;
  }
  .sp-refresh-btn:hover {
    background: rgba(40,91,108,0.08);
    border-color: rgba(40,91,108,0.35);
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(40,91,108,0.12);
  }
  .sp-refresh-btn:active { transform: translateY(0); }
  .sp-refresh-btn.refreshing { pointer-events:none; opacity:.65; }
  .sp-refresh-btn.refreshing .sp-lucide-spin { animation: spRefresh .7s linear infinite; }

  /* ── Snapshot rows ── */
  .sp-snapshot-row { transition: background .12s, transform .12s; }
  .sp-snapshot-row:hover { background: rgba(40,91,108,0.04) !important; transform: translateX(2px); }

  /* ── Attendance card ── */
  .sp-att-card {
    border-radius: 14px; border: 1px solid #e4edf1;
    padding: 14px 16px; background: #f7fafb;
    transition: all .15s ease;
  }
  .sp-att-card:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(21,67,91,.09); border-color: #c8dde5; }
  .sp-att-bar-track { width:100%; height:5px; border-radius:999px; background:#e4edf1; margin-top:8px; overflow:hidden; }
  .sp-att-bar-fill  { height:100%; border-radius:999px; transition:width .6s cubic-bezier(.34,1.56,.64,1); }

  /* ── Ongoing class card ── */
  .sp-ongoing-card {
    border-radius: 18px; padding: 20px 22px;
    position: relative; overflow: hidden;
    background: linear-gradient(135deg,#0d2433 0%,#132f40 40%,#1a3d52 70%,#1e4a61 100%);
    border: 1px solid rgba(255,255,255,.07);
    box-shadow: 0 20px 48px rgba(13,36,51,.45),
                0 0 0 1px rgba(255,255,255,.04) inset,
                0 1px 0 rgba(255,255,255,.08) inset;
  }
  .sp-ongoing-card::before {
    content:''; position:absolute; top:-60px; right:-60px; width:200px; height:200px; border-radius:50%;
    background:radial-gradient(circle,rgba(58,143,168,.18) 0%,transparent 70%); pointer-events:none;
  }
  .sp-ongoing-card::after {
    content:''; position:absolute; bottom:-40px; left:-20px; width:160px; height:160px; border-radius:50%;
    background:radial-gradient(circle,rgba(40,91,108,.12) 0%,transparent 70%); pointer-events:none;
  }

  .sp-toast {
    position:fixed; bottom:28px; left:50%; transform:translateX(-50%);
    background:#17313f; color:#fff; padding:12px 24px; border-radius:999px;
    font-family:'Lexend',sans-serif; font-size:13px; font-weight:600;
    box-shadow:0 8px 28px rgba(0,0,0,.18); z-index:9999;
    animation:spFadeUp .2s ease both; white-space:nowrap;
  }
  .sp-last-updated {
    display:inline-flex; align-items:center; gap:5px;
    font-size:10px; color:#94aab5; font-weight:500;
  }

  /* ── Layout ── */
  .sp-hero-inner { display:flex; align-items:center; justify-content:space-between; gap:20px; position:relative; }
  .sp-hero-stats { display:flex; gap:12px; flex-shrink:0; }
  .sp-two-col    { display:grid; grid-template-columns:1fr 380px; gap:20px; align-items:start; }
  .sp-info-grid  { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
  .sp-att-grid   { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
  .sp-advisor-row { display:flex; gap:14px; align-items:flex-start; margin-bottom:16px; }

  @media(max-width:900px) { .sp-two-col{ grid-template-columns:1fr !important; } }
  @media(max-width:600px) {
    .sp-hero-inner { flex-direction:column !important; align-items:flex-start !important; gap:16px !important; }
    .sp-hero-stats { width:100%; justify-content:flex-start; }
    .sp-hero-stats > div { flex:1 1 0; min-width:0; }
    .sp-hero { padding:20px !important; border-radius:16px !important; }
    .sp-hero-avatar-row { flex-direction:row !important; align-items:center !important; }
  }
  @media(max-width:500px) {
    .sp-info-grid  { grid-template-columns:1fr !important; }
    .sp-att-grid   { grid-template-columns:1fr !important; }
    .sp-snapshot-meta { display:none !important; }
    .sp-card { border-radius:14px !important; }
  }
  @media(max-width:400px) { .sp-advisor-row{ flex-direction:column !important; } }
`;

// ─── Toast ────────────────────────────────────────────────────────────────────
function Toast({ msg }: { msg: string }) {
  return <div className="sp-toast">✦ {msg}</div>;
}

// ─── Ongoing Class Card ───────────────────────────────────────────────────────
function OngoingClassCard({ item }: { item: any }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  const remaining = useMemo(() => {
    const diff = minsFromStr(item.period.end) - nowMins();
    return diff <= 0 ? "Ending" : `${diff}m left`;
  }, [item, tick]);

  const progressPct = useMemo(() => {
    const start = minsFromStr(item.period.start);
    const end   = minsFromStr(item.period.end);
    return Math.min(Math.max(((nowMins() - start) / (end - start)) * 100, 0), 100);
  }, [item, tick]);

  return (
    <div className="sp-ongoing-card sp-card" style={{ animationDelay: "0.02s" }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16 }}>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          <div className="sp-ongoing-glow" style={{ width:8, height:8, borderRadius:"50%", background:"linear-gradient(135deg,#4dd8f0,#27BD66)", boxShadow:"0 0 8px rgba(77,216,240,.6)" }} />
          <span style={{ fontSize:10, fontWeight:800, color:"rgba(255,255,255,.45)", textTransform:"uppercase", letterSpacing:"0.14em" }}>Now In Class</span>
        </div>
        <span style={{ fontSize:11, fontWeight:700, color:"rgba(77,216,240,.9)", background:"rgba(77,216,240,.1)", border:"1px solid rgba(77,216,240,.2)", borderRadius:999, padding:"3px 10px" }}>
          {remaining}
        </span>
      </div>

      <h3 style={{ margin:"0 0 3px", fontSize:18, fontWeight:800, color:"#fff", letterSpacing:"-0.03em", lineHeight:1.2, position:"relative", zIndex:1 }}>
        {item.course.course_title}
      </h3>
      <p style={{ margin:"0 0 16px", fontSize:11, color:"rgba(255,255,255,.38)", fontWeight:500 }}>{item.course.course_code}</p>

      <div style={{ width:"100%", height:3, borderRadius:999, background:"rgba(255,255,255,.08)", marginBottom:16, overflow:"hidden" }}>
        <div style={{ height:"100%", borderRadius:999, width:`${progressPct}%`, background:"linear-gradient(90deg,#3a8fa8,#4dd8f0)", boxShadow:"0 0 8px rgba(77,216,240,.4)", transition:"width 1s ease" }} />
      </div>

      <div style={{ display:"flex", gap:16, flexWrap:"wrap" }}>
        {[
          { icon: <svg width="11" height="11" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="5.5" stroke="rgba(255,255,255,.35)" strokeWidth="1.2"/><path d="M7 4v3l2 2" stroke="rgba(255,255,255,.35)" strokeWidth="1.2" strokeLinecap="round"/></svg>, value: `${fmt12(item.period.start)} – ${fmt12(item.period.end)}` },
          { icon: <svg width="11" height="11" viewBox="0 0 14 14" fill="none"><rect x="2" y="2" width="10" height="10" rx="2" stroke="rgba(255,255,255,.35)" strokeWidth="1.2"/><path d="M2 5h10" stroke="rgba(255,255,255,.35)" strokeWidth="1.2"/></svg>, value: item.course.room_no || "—" },
          { icon: <svg width="11" height="11" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="5" r="2.5" stroke="rgba(255,255,255,.35)" strokeWidth="1.2"/><path d="M2 12c0-2.8 2.2-4 5-4s5 1.2 5 4" stroke="rgba(255,255,255,.35)" strokeWidth="1.2" strokeLinecap="round"/></svg>, value: item.course.faculty_name?.split("(")[0]?.trim() || "—" },
        ].map((m, i) => (
          <div key={i} style={{ display:"flex", alignItems:"center", gap:5 }}>
            {m.icon}
            <span style={{ fontSize:11, color:"rgba(255,255,255,.45)", fontWeight:500, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", maxWidth:160 }}>{m.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Attendance Course Card ───────────────────────────────────────────────────
function AttCourseCard({ code, info }: { code: string; info: any }) {
  const pct = Number(info.attendance_percentage ?? 0);
  return (
    <div className="sp-att-card">
      <div style={{ marginBottom:8, display:"flex", alignItems:"center", justifyContent:"space-between", gap:6 }}>
        <span style={{ fontSize:9, fontWeight:800, color:"#94aab5", textTransform:"uppercase", letterSpacing:"0.12em", background:"#eef3f5", borderRadius:6, padding:"2px 7px" }}>
          {info.category || "Theory"}
        </span>
        <span style={{ fontSize:12, fontWeight:800, color:attColor(pct), background:attBg(pct), borderRadius:999, padding:"2px 10px" }}>
          {pct.toFixed(0)}%
        </span>
      </div>
      <p style={{ margin:"0 0 2px", fontSize:12, fontWeight:700, color:"#17313f", lineHeight:1.3 }}>{info.course_title}</p>
      <p style={{ margin:"0 0 10px", fontSize:10, color:"#94aab5", fontWeight:500 }}>{info.faculty_name?.split("(")[0]?.trim()}</p>
      <div style={{ display:"flex", gap:12, marginBottom:4 }}>
        <span style={{ fontSize:10, color:"#94aab5" }}>
          <span style={{ fontWeight:700, color:"#17313f" }}>{info.hours_conducted - info.hours_absent}</span>/{info.hours_conducted} hrs
        </span>
        {info.hours_absent > 0 && <span style={{ fontSize:10, color:"#EF4444", fontWeight:600 }}>{info.hours_absent} absent</span>}
      </div>
      <div className="sp-att-bar-track">
        <div className="sp-att-bar-fill" style={{ width:`${pct}%`, background:attColor(pct) }} />
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function StudentDashboardPage() {
  const { user } = useAuth();

  const [dbData, setDbData]           = useState<any>(null);
  const [avail, setAvail]             = useState<AvailStatus>("available");
  const [availReason, setAvailReason] = useState<string | undefined>();
  const [availEnd, setAvailEnd]       = useState<string | undefined>();
  const [loading, setLoading]         = useState(true);
  const [refreshing, setRefreshing]   = useState(false);
  const [toast, setToast]             = useState<string | null>(null);
  const [now, setNow]                 = useState(new Date());
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // tick every minute — keeps live schedule + availability fresh
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  // ── Fetch student data + availability record ───────────────────────────────
  const fetchData = useCallback(async (isRefresh = false) => {
    if (!supabase) { setLoading(false); return; }

    // Resolve netid — try all possible locations
    const netid =
      user?.timetable?.student_info?.registration_number ||
      user?.attendance?.student_info?.registration_number ||
      user?.netid;
    if (!netid) { setLoading(false); return; }

    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    const [{ data: stud }, { data: av }] = await Promise.all([
      supabase
        .from("students")
        .select("id, netid, data, updated_at, created_at")
        .eq("netid", netid)
        .single(),
      // Query availability by netid (matches admin/students page)
      supabase
        .from("availability")
        .select("status, start_date, end_date, reason, custom_reason")
        .eq("netid", netid)
        .maybeSingle(),
    ]);

    setDbData(stud);

    // Resolve availability using the same logic as admin/students page
    const availRec: AvailRec | null = av
      ? { status: av.status, start_date: av.start_date, end_date: av.end_date, reason: av.reason, custom_reason: av.custom_reason }
      : null;
    const resolved = resolveAvailability(availRec, stud?.data ?? user);
    setAvail(resolved.status);
    setAvailReason(resolved.reason);
    setAvailEnd(resolved.endDate);

    const ts = stud?.updated_at || stud?.created_at;
    setLastUpdated(ts ? new Date(ts) : new Date());

    if (isRefresh) {
      setRefreshing(false);
      showToast("Dashboard refreshed");
    } else {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { fetchData(false); }, [fetchData]);

  // Re-resolve availability every minute from existing data (no DB call)
  // so "in_class" flips correctly as time passes
  useEffect(() => {
    if (!dbData) return;
    const availRec: AvailRec | null = null; // we don't re-store the raw rec, so just retrigger fetchData
    // Simple approach: re-run computeTimetableAvail portion only
    const data = dbData?.data ?? user;
    try {
      const dayOrder = data?.attendance?.day_order;
      const batch    = String(data?.timetable?.student_info?.batch ?? "1");
      const courses: any[] = data?.timetable?.courses ?? [];
      if (dayOrder && courses.length > 0) {
        const activeSlot = getActiveSlot(Number(dayOrder), batch);
        if (avail !== "busy") {
          // only update in_class / available; don't override manual busy
          if (activeSlot) {
            const hasClass = courses.some((c: any) => slotMatch(c.slot ?? "", activeSlot));
            setAvail(hasClass ? "in_class" : "available");
          } else {
            setAvail("available");
          }
        }
      }
    } catch { /* no-op */ }
  }, [now]); // eslint-disable-line react-hooks/exhaustive-deps

  const data = dbData?.data ?? user;

  // ── Derived student fields ────────────────────────────────────────────────
  const name       = s(dig(data,"timetable.student_info.name")                || dig(data,"attendance.student_info.name"));
  const regNo      = s(dig(data,"timetable.student_info.registration_number") || dig(data,"attendance.student_info.registration_number"));
  const dept       = s(dig(data,"timetable.student_info.department")          || dig(data,"attendance.student_info.department"));
  const program    = s(dig(data,"timetable.student_info.program")             || dig(data,"attendance.student_info.program"));
  const semester   = s(dig(data,"timetable.student_info.semester")            || dig(data,"attendance.student_info.semester"));
  const batch      = s(dig(data,"timetable.student_info.batch"));
  const mobile     = s(dig(data,"timetable.student_info.mobile"));
  const spec       = s(dig(data,"attendance.student_info.specialization"));
  const enrollSt   = dig(data,"attendance.student_info.enrollment_status");
  const isVerified = enrollSt === "true" || enrollSt === true;
  const overallAtt = dig(data,"attendance.attendance.overall_attendance");

  const faRaw  = dig(data,"timetable.advisors.faculty_advisor");
  const faName = s(faRaw?.name || faRaw);
  const faEmail= s(faRaw?.email);
  const faPhone= s(faRaw?.phone);

  const aaRaw  = dig(data,"timetable.advisors.academic_advisor");
  const aaName = s(aaRaw?.name || aaRaw);
  const aaEmail= s(aaRaw?.email);

  const courses: any[] = dig(data,"timetable.courses") || [];
  const dayOrder = Number(dig(data,"attendance.day_order") || 0);

  // ── Attendance per course ─────────────────────────────────────────────────
  const attCourses: Record<string, any> = dig(data,"attendance.attendance.courses") || {};
  const attCourseList = Object.entries(attCourses)
    .filter(([, info]: [string, any]) => info.category === "Theory")
    .sort(([, a]: [string, any], [, b]: [string, any]) => Number(a.attendance_percentage) - Number(b.attendance_percentage));

  // ── Availability badge config ─────────────────────────────────────────────
  const availCfg = avail === "available"
    ? { label:"Available", color:"#27BD66", bg:"rgba(39,189,102,0.15)", pulse:true }
    : avail === "in_class"
    ? { label:"In Class",  color:"#D00026", bg:"rgba(208,0,38,0.15)",   pulse:false }
    : { label:"Busy",      color:"#F59E0B", bg:"rgba(245,158,11,0.15)", pulse:false };

  // ── Today's schedule ──────────────────────────────────────────────────────
  const todaySchedule = useMemo(() => {
    if (!dayOrder || !courses.length) return [];
    const grid    = batch === "2" ? BATCH2_GRID : BATCH1_GRID;
    const dayGrid = grid[dayOrder];
    if (!dayGrid) return [];
    const result: { period: typeof PERIODS[0]; course: any; state:"past"|"ongoing"|"upcoming" }[] = [];
    for (const p of PERIODS) {
      const slot = dayGrid[p.period];
      if (!slot) continue;
      const course = courses.find((c: any) => slotMatch(c.slot ?? "", slot));
      if (course) result.push({ period: p, course, state: periodState(p) });
    }
    const seen = new Set<string>();
    return result.filter((r) => {
      const key = `${r.course.course_code}-${r.period.start}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [courses, dayOrder, batch, now]);

  const ongoingItem = todaySchedule.find((i) => i.state === "ongoing");
  const firstInit   = name.split(" ").slice(0, 2).map((w: string) => w[0]?.toUpperCase() ?? "").join("");

  // ── Loading state ─────────────────────────────────────────────────────────
  if (loading) {
    return (
      <>
        <style>{CSS}</style>
        <div className="sp-page" style={{ display:"flex", alignItems:"center", justifyContent:"center", height:300 }}>
          <div style={{ width:36, height:36, borderRadius:"50%", border:"3px solid #dbe7eb", borderTopColor:"#285b6c", animation:"spSpin .8s linear infinite" }} />
        </div>
      </>
    );
  }

  return (
    <>
      <style>{CSS}</style>
      {toast && <Toast msg={toast} />}

      <div className="sp-page" style={{ display:"flex", flexDirection:"column", gap:20 }}>

        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <div className="sp-hero" style={{ background:"linear-gradient(135deg,#173f4e 0%,#285b6c 55%,#3a8fa8 100%)", borderRadius:24, padding:"28px 32px", position:"relative", overflow:"hidden", boxShadow:"0 16px 40px rgba(23,63,78,.28)" }}>
          <div style={{ position:"absolute", top:-40, right:-40, width:220, height:220, borderRadius:"50%", background:"rgba(255,255,255,.04)", pointerEvents:"none" }} />
          <div style={{ position:"absolute", bottom:-60, right:80, width:160, height:160, borderRadius:"50%", background:"rgba(255,255,255,.03)", pointerEvents:"none" }} />

          <div className="sp-hero-inner">
            <div className="sp-hero-avatar-row" style={{ display:"flex", alignItems:"center", gap:20, minWidth:0 }}>
              <div style={{ width:72, height:72, borderRadius:"50%", flexShrink:0, background:"linear-gradient(135deg,#3a8fa8,#49a6d9)", display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontSize:24, fontWeight:800, border:"3px solid rgba(255,255,255,.25)", boxShadow:"0 6px 20px rgba(0,0,0,.2)" }}>
                {firstInit}
              </div>
              <div>
                <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:6, flexWrap:"wrap" }}>
                  {/* Availability badge */}
                  <span style={{ display:"inline-flex", alignItems:"center", gap:5, padding:"3px 10px", borderRadius:999, background:availCfg.bg, color:availCfg.color, fontSize:11, fontWeight:700, letterSpacing:"0.04em" }}>
                    <span className={availCfg.pulse ? "sp-pulse" : ""} style={{ width:6, height:6, borderRadius:"50%", background:availCfg.color }} />
                    {availCfg.label}
                  </span>
                  {/* Busy reason sub-label */}
                  {avail === "busy" && availReason && (
                    <span style={{ fontSize:10, color:"rgba(255,255,255,.5)", fontWeight:500 }}>{availReason}{availEnd ? ` · until ${availEnd}` : ""}</span>
                  )}
                  {isVerified && (
                    <span style={{ display:"inline-flex", alignItems:"center", gap:4, padding:"3px 10px", borderRadius:999, background:"rgba(255,255,255,.12)", color:"#8CD8A6", fontSize:11, fontWeight:700 }}>
                      <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M2 6l3 3 5-5" stroke="#8CD8A6" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      Verified
                    </span>
                  )}
                </div>
                <h1 style={{ margin:0, fontSize:26, fontWeight:800, color:"#fff", letterSpacing:"-0.03em", lineHeight:1.1 }}>
                  Welcome, {name.split(" ")[0]}
                </h1>
                <p style={{ margin:"6px 0 0", fontSize:13, color:"rgba(255,255,255,.6)", lineHeight:1.5 }}>
                  Manage your academic profile, track your progress, and connect with your faculty advisors.
                </p>
              </div>
            </div>

            <div className="sp-hero-stats">
              {[
                { label:"Attendance", value: overallAtt ? `${Number(overallAtt).toFixed(0)}%` : "—" },
                { label:"Semester",   value: semester !== "—" ? `Sem ${semester}` : "—" },
                { label:"Day Order",  value: dayOrder > 0 ? `DO ${dayOrder}` : "—" },
              ].map((st) => (
                <div key={st.label} style={{ textAlign:"center", padding:"12px 18px", background:"rgba(255,255,255,.08)", borderRadius:14, border:"1px solid rgba(255,255,255,.1)" }}>
                  <p style={{ margin:0, fontSize:22, fontWeight:800, color:"#fff", letterSpacing:"-0.04em" }}>{st.value}</p>
                  <p style={{ margin:"3px 0 0", fontSize:10, color:"rgba(255,255,255,.55)", textTransform:"uppercase", letterSpacing:"0.1em" }}>{st.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Two-col layout ────────────────────────────────────────────── */}
        <div className="sp-two-col">

          {/* LEFT */}
          <div style={{ display:"flex", flexDirection:"column", gap:20 }}>

            {/* Ongoing class */}
            {ongoingItem && <OngoingClassCard item={ongoingItem} />}

            {/* Student Info */}
            <div className="sp-card" style={{ background:"#fff", borderRadius:20, border:"1px solid #e4edf1", boxShadow:"0 8px 28px rgba(21,67,91,.07)", overflow:"hidden", animationDelay:"0.06s" }}>
              <div style={{ padding:"18px 22px 0" }}>
                <p style={{ margin:0, fontSize:9, fontWeight:800, color:"#94aab5", textTransform:"uppercase", letterSpacing:"0.15em" }}>Student Information</p>
                <h2 style={{ margin:"3px 0 0", fontSize:15, fontWeight:800, color:"#17313f" }}>Your Profile</h2>
              </div>
              <div style={{ padding:"16px 22px 22px" }}>
                <div className="sp-info-grid">
                  {[
                    { label:"Full Name",           value:name },
                    { label:"Registration Number", value:regNo },
                    { label:"Department",          value:dept },
                    { label:"Program",             value:program },
                    { label:"Semester",            value:semester !== "—" ? `Semester ${semester}` : "—" },
                    { label:"Batch",               value:batch },
                    { label:"Specialization",      value:spec },
                    { label:"Mobile",              value:mobile },
                  ].map((f) => (
                    <div key={f.label} style={{ background:"#f7fafb", borderRadius:12, padding:"11px 14px", border:"1px solid #e4edf1" }}>
                      <p style={{ margin:0, fontSize:9, fontWeight:700, color:"#94aab5", textTransform:"uppercase", letterSpacing:"0.12em" }}>{f.label}</p>
                      <p style={{ margin:"4px 0 0", fontSize:13, fontWeight:600, color:"#17313f" }}>{f.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Attendance per course */}
            {attCourseList.length > 0 && (
              <div className="sp-card" style={{ background:"#fff", borderRadius:20, border:"1px solid #e4edf1", boxShadow:"0 8px 28px rgba(21,67,91,.07)", overflow:"hidden", animationDelay:"0.1s" }}>
                <div style={{ padding:"18px 22px 0", display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:8 }}>
                  <div>
                    <p style={{ margin:0, fontSize:9, fontWeight:800, color:"#94aab5", textTransform:"uppercase", letterSpacing:"0.15em" }}>Attendance Tracker</p>
                    <h2 style={{ margin:"3px 0 0", fontSize:15, fontWeight:800, color:"#17313f" }}>Course-wise Attendance</h2>
                  </div>
                  <div style={{ textAlign:"center", padding:"8px 14px", background: overallAtt && Number(overallAtt) >= 75 ? "rgba(39,189,102,.08)" : "rgba(239,68,68,.08)", borderRadius:12, border:`1px solid ${overallAtt && Number(overallAtt) >= 75 ? "rgba(39,189,102,.2)" : "rgba(239,68,68,.2)"}` }}>
                    <p style={{ margin:0, fontSize:18, fontWeight:800, color: overallAtt && Number(overallAtt) >= 75 ? "#1D7942" : "#EF4444", letterSpacing:"-0.03em" }}>
                      {overallAtt ? `${Number(overallAtt).toFixed(1)}%` : "—"}
                    </p>
                    <p style={{ margin:"2px 0 0", fontSize:9, color:"#94aab5", fontWeight:700, textTransform:"uppercase", letterSpacing:"0.1em" }}>Overall</p>
                  </div>
                </div>
                <div style={{ padding:"14px 22px 20px" }}>
                  <div className="sp-att-grid">
                    {attCourseList.map(([code, info]) => (
                      <AttCourseCard key={code} code={code} info={info} />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Live Schedule */}
            <div className="sp-card" style={{ background:"#fff", borderRadius:20, border:"1px solid #e4edf1", boxShadow:"0 8px 28px rgba(21,67,91,.07)", overflow:"hidden", animationDelay:"0.12s" }}>
              <div style={{ padding:"18px 22px 0", display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:8 }}>
                <div>
                  <p style={{ margin:0, fontSize:9, fontWeight:800, color:"#94aab5", textTransform:"uppercase", letterSpacing:"0.15em" }}>Live Schedule</p>
                  <h2 style={{ margin:"3px 0 0", fontSize:15, fontWeight:800, color:"#17313f" }}>
                    Today's Timetable
                    {dayOrder > 0 && (
                      <span style={{ marginLeft:8, fontSize:11, fontWeight:600, color:"#285b6c", background:"rgba(40,91,108,.08)", borderRadius:999, padding:"2px 9px" }}>
                        Day {dayOrder}
                      </span>
                    )}
                  </h2>
                </div>

                {/* ── Refresh button using lucide-react RefreshCw (matches admin page) ── */}
                <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:4 }}>
                  <button
                    className={`sp-refresh-btn${refreshing ? " refreshing" : ""}`}
                    onClick={() => !refreshing && fetchData(true)}
                    disabled={refreshing}
                    title="Re-fetch latest data from database"
                  >
                    <RefreshCw
                      size={13}
                      strokeWidth={2.4}
                      className="sp-lucide-spin"
                      style={{ color:"#285b6c", flexShrink:0 }}
                    />
                    {refreshing ? "Refreshing…" : "Refresh"}
                  </button>
                  {lastUpdated && (
                    <span className="sp-last-updated">
                      <svg width="9" height="9" viewBox="0 0 12 12" fill="none">
                        <circle cx="6" cy="6" r="4.5" stroke="#94aab5" strokeWidth="1.2"/>
                        <path d="M6 3.5v2.5l1.5 1.5" stroke="#94aab5" strokeWidth="1.2" strokeLinecap="round"/>
                      </svg>
                      Updated {fmtRelativeTime(lastUpdated)}
                    </span>
                  )}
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
                      const bgColor     = isOngoing ? "rgba(40,91,108,.05)" : isUp ? "rgba(39,189,102,.04)" : "transparent";
                      return (
                        <div key={i} className="sp-snapshot-row" style={{ display:"flex", alignItems:"center", gap:14, padding:"12px 14px", borderRadius:12, background:bgColor, border:isOngoing ? "1px solid rgba(40,91,108,.15)" : "1px solid transparent", opacity:isPast ? 0.5 : 1 }}>
                          <div style={{ textAlign:"right", flexShrink:0, width:70 }}>
                            <p style={{ margin:0, fontSize:12, fontWeight:700, color:accentColor }}>{fmt12(item.period.start)}</p>
                            <p style={{ margin:"1px 0 0", fontSize:10, color:"#94aab5" }}>{fmt12(item.period.end)}</p>
                          </div>
                          <div style={{ display:"flex", flexDirection:"column", alignItems:"center", flexShrink:0 }}>
                            <div className={isOngoing ? "sp-pulse" : ""} style={{ width:10, height:10, borderRadius:"50%", background:accentColor }} />
                          </div>
                          <div style={{ flex:1, minWidth:0 }}>
                            <p style={{ margin:0, fontSize:13, fontWeight:700, color:"#17313f", wordBreak:"break-word" }}>{item.course.course_title}</p>
                            <div className="sp-snapshot-meta" style={{ display:"flex", gap:12, marginTop:3, flexWrap:"wrap" }}>
                              <span style={{ fontSize:11, color:"#94aab5" }}>{item.course.room_no || "—"}</span>
                              <span style={{ fontSize:11, color:"#94aab5" }}>·</span>
                              <span style={{ fontSize:11, color:"#94aab5", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", maxWidth:180 }}>{item.course.faculty_name}</span>
                            </div>
                          </div>
                          {isOngoing && <span style={{ flexShrink:0, padding:"3px 9px", borderRadius:999, background:"rgba(40,91,108,.1)", color:"#285b6c", fontSize:10, fontWeight:700, letterSpacing:"0.05em" }}>IN PROGRESS</span>}
                          {isUp      && <span style={{ flexShrink:0, padding:"3px 9px", borderRadius:999, background:"rgba(39,189,102,.1)", color:"#1D7942", fontSize:10, fontWeight:700, letterSpacing:"0.05em" }}>UPCOMING</span>}
                          {isPast    && <span style={{ flexShrink:0, padding:"3px 9px", borderRadius:999, background:"#f7fafb", color:"#94aab5", fontSize:10, fontWeight:700, letterSpacing:"0.05em" }}>DONE</span>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT */}
          <div style={{ display:"flex", flexDirection:"column", gap:20 }}>

            {/* Faculty Advisor */}
            <div className="sp-card" style={{ background:"#fff", borderRadius:20, border:"1px solid #e4edf1", boxShadow:"0 8px 28px rgba(21,67,91,.07)", padding:"20px 22px", animationDelay:"0.08s" }}>
              <p style={{ margin:"0 0 14px", fontSize:9, fontWeight:800, color:"#94aab5", textTransform:"uppercase", letterSpacing:"0.15em" }}>Faculty Advisor</p>
              {faName !== "—" ? (
                <div className="sp-advisor-row">
                  <div style={{ width:54, height:54, borderRadius:"50%", background:"linear-gradient(135deg,#285b6c,#49a6d9)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, color:"#fff", fontSize:18, fontWeight:700 }}>
                    {faName.split(" ").map((w: string) => w[0]).slice(0, 2).join("").toUpperCase()}
                  </div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <p style={{ margin:0, fontSize:14, fontWeight:800, color:"#17313f" }}>{faName}</p>
                    <p style={{ margin:"2px 0 0", fontSize:11, color:"#94aab5" }}>Faculty Advisor</p>
                    {faEmail !== "—" && (
                      <div style={{ display:"flex", alignItems:"center", gap:5, marginTop:8 }}>
                        <div style={{ width:28, height:28, borderRadius:8, background:"rgba(40,91,108,.08)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                          <svg width="12" height="12" viewBox="0 0 14 14" fill="none"><rect x="1" y="3" width="12" height="8" rx="1.5" stroke="#285b6c" strokeWidth="1.2"/><path d="M1 4l6 4 6-4" stroke="#285b6c" strokeWidth="1.2"/></svg>
                        </div>
                        <span style={{ fontSize:11, color:"#285b6c", fontWeight:600, wordBreak:"break-all" }}>{faEmail}</span>
                      </div>
                    )}
                    {faPhone !== "—" && (
                      <div style={{ display:"flex", alignItems:"center", gap:5, marginTop:6 }}>
                        <div style={{ width:28, height:28, borderRadius:8, background:"rgba(40,91,108,.08)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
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
              {aaName !== "—" && (
                <div style={{ marginTop:faName !== "—" ? 14 : 0, paddingTop:faName !== "—" ? 14 : 0, borderTop:faName !== "—" ? "1px solid #f0f5f7" : "none" }}>
                  <p style={{ margin:"0 0 8px", fontSize:9, fontWeight:700, color:"#94aab5", textTransform:"uppercase", letterSpacing:"0.12em" }}>Academic Advisor</p>
                  <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                    <div style={{ width:34, height:34, borderRadius:"50%", background:"linear-gradient(135deg,#3a8fa8,#49a6d9)", display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontSize:12, fontWeight:700, flexShrink:0 }}>
                      {aaName.split(" ").map((w: string) => w[0]).slice(0, 2).join("").toUpperCase()}
                    </div>
                    <div style={{ minWidth:0 }}>
                      <p style={{ margin:0, fontSize:12, fontWeight:700, color:"#17313f" }}>{aaName}</p>
                      {aaEmail !== "—" && <p style={{ margin:"2px 0 0", fontSize:11, color:"#285b6c", wordBreak:"break-all" }}>{aaEmail}</p>}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Stats */}
            {attCourseList.length > 0 && (
              <div className="sp-card" style={{ background:"#fff", borderRadius:20, border:"1px solid #e4edf1", boxShadow:"0 8px 28px rgba(21,67,91,.07)", padding:"20px 22px", animationDelay:"0.14s" }}>
                <p style={{ margin:"0 0 14px", fontSize:9, fontWeight:800, color:"#94aab5", textTransform:"uppercase", letterSpacing:"0.15em" }}>Quick Stats</p>
                <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                  <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"10px 14px", background:"rgba(239,68,68,.05)", borderRadius:12, border:"1px solid rgba(239,68,68,.1)" }}>
                    <span style={{ fontSize:12, fontWeight:600, color:"#17313f" }}>Total Hours Absent</span>
                    <span style={{ fontSize:16, fontWeight:800, color:"#EF4444" }}>{dig(data,"attendance.attendance.total_hours_absent") || "—"}</span>
                  </div>
                  <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"10px 14px", background:"rgba(40,91,108,.05)", borderRadius:12, border:"1px solid rgba(40,91,108,.08)" }}>
                    <span style={{ fontSize:12, fontWeight:600, color:"#17313f" }}>Total Hours Conducted</span>
                    <span style={{ fontSize:16, fontWeight:800, color:"#285b6c" }}>{dig(data,"attendance.attendance.total_hours_conducted") || "—"}</span>
                  </div>
                  {(() => {
                    const below = attCourseList.filter(([, info]: [string, any]) => Number(info.attendance_percentage) < 75);
                    if (below.length === 0) return (
                      <div style={{ display:"flex", alignItems:"center", gap:8, padding:"10px 14px", background:"rgba(39,189,102,.06)", borderRadius:12, border:"1px solid rgba(39,189,102,.15)" }}>
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2 7l3.5 3.5 6.5-7" stroke="#27BD66" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
                        <span style={{ fontSize:12, fontWeight:600, color:"#1D7942" }}>All courses above 75% 🎉</span>
                      </div>
                    );
                    return (
                      <div style={{ padding:"10px 14px", background:"rgba(239,68,68,.05)", borderRadius:12, border:"1px solid rgba(239,68,68,.12)" }}>
                        <p style={{ margin:"0 0 6px", fontSize:11, fontWeight:700, color:"#EF4444" }}>
                          {below.length} course{below.length > 1 ? "s" : ""} below 75%
                        </p>
                        {below.map(([, info]: [string, any]) => (
                          <p key={info.course_title} style={{ margin:"2px 0 0", fontSize:11, color:"#94aab5" }}>
                            · {info.course_title} — {Number(info.attendance_percentage).toFixed(1)}%
                          </p>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

          </div>
        </div>
      </div>
    </>
  );
}