"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "@/lib/supabase";

// ─── Types ────────────────────────────────────────────────────────────────────
type AvailStatus = "available" | "busy" | "unknown";

interface StudentRow {
  id: string;
  netid: string;
  data: any;
  avail: AvailStatus;
  availReason?: string;
  availEnd?: string;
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

// Teal/green only palette — no orange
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

// Safe renderer — never lets an object reach JSX
const s2 = (v: any): string =>
  v && typeof v === "object" ? (v.name || JSON.stringify(v)) : String(v || "—");

const DOMAINS = ["Computer Science", "Information Tech", "Cyber Security", "Software Eng", "Electronics"];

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
  @media (max-width: 900px) {
    .ib-layout   { flex-direction: column !important; }
    .ib-sidebar  { width: 100% !important; position: static !important; }
    .ib-stats-grid { grid-template-columns: 1fr 1fr !important; }
  }
  @media (max-width: 600px) {
    .ib-stats-grid  { grid-template-columns: 1fr !important; }
    .ib-hide-mobile { display: none !important; }
    .ib-toolbar     { flex-direction: column !important; align-items: flex-start !important; gap: 10px !important; }
    .ib-search-wrap { width: 100% !important; }
    .ib-search-input { width: 100% !important; }
    .ib-modal-card  { width: calc(100vw - 20px) !important; max-height: 92vh !important; overflow-y: auto; }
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
  const name       = s2(dig(d, "timetable.student_info.name") || dig(d, "attendance.student_info.name") || student.netid);
  const dept       = s2(dig(d, "timetable.student_info.department") || dig(d, "attendance.student_info.department"));
  const program    = s2(dig(d, "timetable.student_info.program") || dig(d, "attendance.student_info.program"));
  const semester   = s2(dig(d, "timetable.student_info.semester") || dig(d, "attendance.student_info.semester"));
  const regNo      = s2(dig(d, "timetable.student_info.registration_number") || dig(d, "attendance.student_info.registration_number"));
  const mobile     = s2(dig(d, "timetable.student_info.mobile"));
  const batch      = s2(dig(d, "timetable.student_info.batch"));
  const spec       = s2(dig(d, "attendance.student_info.specialization"));
  const enrollSt   = s2(dig(d, "attendance.student_info.enrollment_status"));
  const credits    = s2(dig(d, "timetable.total_credits"));
  const overallAtt = s2(dig(d, "attendance.attendance.overall_attendance"));
  const advisor    = s2(dig(d, "timetable.advisors.faculty_advisor"));
  const courses: any[] = dig(d, "timetable.courses") || [];

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const attNum = parseFloat(String(overallAtt).replace("%", ""));
  const attColor = attNum >= 75 ? "#27BD66" : attNum >= 60 ? "#3a8fa8" : "#D00026";

  const infoFields = [
    { label: "Department",   value: dept },
    { label: "Program",      value: program },
    { label: "Semester",     value: semester !== "—" ? `Sem ${semester}` : "—" },
    { label: "Batch",        value: batch },
    { label: "Specialization", value: spec },
    { label: "Enrollment",   value: enrollSt },
    { label: "Mobile",       value: mobile },
    { label: "Total Credits",value: credits },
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
                {student.avail === "available" ? "Available" : student.avail === "busy" ? "Busy" : "Unknown"}
              </span>
            </div>
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: "22px 26px", display: "flex", flexDirection: "column", gap: 18 }}>

          {/* Info grid */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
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

          {/* Attendance */}
          {overallAtt !== "—" && (
            <div style={{ background: "#f7fafb", borderRadius: 14, padding: "14px 16px", border: "1px solid #e4edf1" }}>
              <p style={{ margin: "0 0 10px", fontSize: 10, fontWeight: 700, color: "#94aab5", textTransform: "uppercase", letterSpacing: "0.13em" }}>Overall Attendance</p>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ fontSize: 30, fontWeight: 800, color: attColor, letterSpacing: "-0.04em" }}>{overallAtt}</span>
                <div style={{ flex: 1, height: 7, background: "#e4edf1", borderRadius: 99, overflow: "hidden" }}>
                  <div style={{
                    height: "100%", borderRadius: 99,
                    width: `${Math.min(attNum || 0, 100)}%`,
                    background: `linear-gradient(90deg,${attColor},${attColor}99)`,
                    transition: "width 0.7s ease",
                  }} />
                </div>
              </div>
            </div>
          )}

          {/* Advisor */}
          {advisor !== "—" && (
            <div style={{
              display: "flex", alignItems: "center", gap: 12,
              background: "rgba(40,91,108,0.05)", borderRadius: 12,
              padding: "12px 14px", border: "1px solid rgba(40,91,108,0.12)",
            }}>
              <div style={{
                width: 34, height: 34, borderRadius: "50%",
                background: "linear-gradient(135deg,#285b6c,#49a6d9)",
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
              }}>
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                  <path d="M8 7a3 3 0 100-6 3 3 0 000 6zm-5 8a5 5 0 0110 0H3z" fill="white" fillOpacity=".9"/>
                </svg>
              </div>
              <div>
                <p style={{ margin: 0, fontSize: 9, fontWeight: 700, color: "#285b6c", textTransform: "uppercase", letterSpacing: "0.13em" }}>Faculty Advisor</p>
                <p style={{ margin: "2px 0 0", fontSize: 13, fontWeight: 600, color: "#17313f" }}>{advisor}</p>
              </div>
            </div>
          )}

          {/* Courses */}
          {courses.length > 0 && (
            <div>
              <p style={{ margin: "0 0 9px", fontSize: 10, fontWeight: 700, color: "#94aab5", textTransform: "uppercase", letterSpacing: "0.13em" }}>Enrolled Courses</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                {courses.slice(0, 5).map((c: any, i: number) => (
                  <div key={i} style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    background: "#f7fafb", borderRadius: 9, padding: "9px 13px",
                    border: "1px solid #e4edf1",
                  }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: "#17313f" }}>{s2(c.course_name || c.name || `Course ${i + 1}`)}</span>
                    {(c.credits || c.credit_hours) && (
                      <span style={{ fontSize: 11, fontWeight: 700, color: "#285b6c", background: "#d8edf3", borderRadius: 999, padding: "2px 8px" }}>
                        {c.credits || c.credit_hours} cr
                      </span>
                    )}
                  </div>
                ))}
                {courses.length > 5 && (
                  <p style={{ margin: "3px 0 0", fontSize: 11, color: "#94aab5", textAlign: "center" }}>+{courses.length - 5} more</p>
                )}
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
  const [selDepts, setSelDepts]       = useState<string[]>([]);
  const [avFilter, setAvFilter]       = useState<"all" | "available" | "busy">("all");
  const [page, setPage]               = useState(1);
  const [selected, setSelected]       = useState<StudentRow | null>(null);
  const [exportPulse, setExportPulse] = useState(false);

  const PER_PAGE = 8;

  // ── Fetch ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const [{ data: studs, error: sErr }, { data: avails, error: aErr }] = await Promise.all([
          supabase.from("students").select("id, netid, data"),
          supabase.from("availability").select("netid, data"),
        ]);
        if (sErr) throw sErr;
        if (aErr) throw aErr;

        const availMap = new Map<string, any>();
        (avails ?? []).forEach((a) => availMap.set(a.netid, a.data));

        const rows: StudentRow[] = (studs ?? []).map((s) => {
          const av = availMap.get(s.netid);
          const status: AvailStatus =
            av?.status === "available" ? "available" :
            av?.status === "busy"      ? "busy"      : "unknown";
          return {
            id: s.id, netid: s.netid, data: s.data,
            avail: status,
            availReason: av?.reason || av?.customReason,
            availEnd: av?.endDate,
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
  const getName   = useCallback((s: StudentRow) => s2(dig(s.data, "timetable.student_info.name") || dig(s.data, "attendance.student_info.name") || s.netid), []);
  const getDept   = useCallback((s: StudentRow) => s2(dig(s.data, "timetable.student_info.department") || dig(s.data, "attendance.student_info.department") || "—"), []);
  const getProgram= useCallback((s: StudentRow) => s2(dig(s.data, "timetable.student_info.program") || dig(s.data, "attendance.student_info.program") || "—"), []);
  const getSem    = useCallback((s: StudentRow) => s2(dig(s.data, "timetable.student_info.semester") || dig(s.data, "attendance.student_info.semester") || "—"), []);
  const getRegNo  = useCallback((s: StudentRow) => s2(dig(s.data, "timetable.student_info.registration_number") || dig(s.data, "attendance.student_info.registration_number") || "—"), []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return students.filter((s) => {
      const matchQ = !q || [getName(s), getDept(s), getProgram(s), getRegNo(s), s.netid]
        .some((v) => v.toLowerCase().includes(q));
      const matchD = selDepts.length === 0 || selDepts.some((d) => getDept(s).toLowerCase().includes(d.toLowerCase().split(" ")[0]));
      const matchA = avFilter === "all" || s.avail === avFilter || (avFilter === "busy" && s.avail === "unknown");
      return matchQ && matchD && matchA;
    });
  }, [students, search, selDepts, avFilter, getName, getDept, getProgram, getRegNo]);

  const totalPages = Math.ceil(filtered.length / PER_PAGE);
  const paginated  = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const availCount = students.filter((s) => s.avail === "available").length;
  const deptCounts = students.reduce<Record<string, number>>((m, s) => {
    const d = getDept(s); m[d] = (m[d] || 0) + 1; return m;
  }, {});
  const topDept = Object.entries(deptCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";

  const toggleDept = (d: string) => { setPage(1); setSelDepts((p) => p.includes(d) ? p.filter((x) => x !== d) : [...p, d]); };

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
              accent: "#285b6c",
              bg: "linear-gradient(135deg,#1e5c6e 0%,#3a8fa8 100%)",
              icon: (
                <svg width="20" height="20" viewBox="0 0 22 22" fill="none">
                  <path d="M11 10a4 4 0 100-8 4 4 0 000 8zm-7 10a7 7 0 0114 0H4z" fill="rgba(255,255,255,0.9)"/>
                </svg>
              ),
            },
            {
              label: "Project Ready", value: loading ? "…" : availCount,
              sub: "Available now",
              accent: "#1a6b45",
              bg: "linear-gradient(135deg,#1a6b45 0%,#2d9e6b 100%)",
              icon: (
                <svg width="20" height="20" viewBox="0 0 22 22" fill="none">
                  <circle cx="11" cy="11" r="9" stroke="rgba(255,255,255,0.9)" strokeWidth="1.5"/>
                  <path d="M7 11l3 3 5-5" stroke="rgba(255,255,255,0.9)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              ),
            },
            {
              label: "Top Department", value: loading ? "…" : topDept.split(" ")[0],
              sub: loading ? "" : topDept,
              accent: "#173f4e",
              bg: "linear-gradient(135deg,#173f4e 0%,#285b6c 100%)",
              icon: (
                <svg width="20" height="20" viewBox="0 0 22 22" fill="none">
                  <path d="M3 19l5-10 5 5 4-8 4 13" stroke="rgba(255,255,255,0.9)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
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
            }}
          >
            {/* Header */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <p style={{ margin: 0, fontSize: 10, fontWeight: 800, color: "#17313f", textTransform: "uppercase", letterSpacing: "0.16em" }}>Filters</p>
              {(selDepts.length > 0 || avFilter !== "all") && (
                <button
                  onClick={() => { setSelDepts([]); setAvFilter("all"); setPage(1); }}
                  style={{ border: "none", background: "none", fontSize: 11, color: "#D00026", fontWeight: 700, cursor: "pointer", fontFamily: "'Lexend',sans-serif", padding: 0 }}
                >
                  Clear all
                </button>
              )}
            </div>

            {/* Department */}
            <p style={{ margin: "0 0 8px", fontSize: 9, fontWeight: 700, color: "#94aab5", textTransform: "uppercase", letterSpacing: "0.15em" }}>Department</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 18 }}>
              {DOMAINS.map((d) => {
                const active = selDepts.includes(d);
                return (
                  <label
                    key={d}
                    className="ib-filter-btn"
                    onClick={() => toggleDept(d)}
                    style={{
                      display: "flex", alignItems: "center", gap: 9,
                      cursor: "pointer", padding: "6px 8px", borderRadius: 9,
                      background: active ? "rgba(40,91,108,0.08)" : "transparent",
                      border: active ? "1px solid rgba(40,91,108,0.2)" : "1px solid transparent",
                    }}
                  >
                    <span style={{
                      width: 15, height: 15, borderRadius: 4, flexShrink: 0,
                      border: active ? "none" : "1.5px solid #c8d8de",
                      background: active ? "linear-gradient(135deg,#285b6c,#49a6d9)" : "#fff",
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}>
                      {active && (
                        <svg width="9" height="9" viewBox="0 0 10 10" fill="none">
                          <path d="M2 5l2.5 2.5 3.5-4" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      )}
                    </span>
                    <span style={{ fontSize: 12, fontWeight: active ? 700 : 500, color: active ? "#1e5c6e" : "#2d4a55" }}>{d}</span>
                  </label>
                );
              })}
            </div>

            <div style={{ height: 1, background: "#e4edf1", margin: "0 0 18px" }} />

            {/* Availability */}
            <p style={{ margin: "0 0 8px", fontSize: 9, fontWeight: 700, color: "#94aab5", textTransform: "uppercase", letterSpacing: "0.15em" }}>Availability</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 20 }}>
              {(["all", "available", "busy"] as const).map((v) => {
                const labels = { all: "All Students", available: "Open for Hire", busy: "Busy / In Projects" };
                const colors = { all: "#285b6c", available: "#27BD66", busy: "#D00026" };
                const active = avFilter === v;
                return (
                  <label
                    key={v}
                    className="ib-filter-btn"
                    onClick={() => { setAvFilter(v); setPage(1); }}
                    style={{
                      display: "flex", alignItems: "center", gap: 9,
                      cursor: "pointer", padding: "6px 8px", borderRadius: 9,
                      background: active ? `${colors[v]}12` : "transparent",
                      border: active ? `1px solid ${colors[v]}30` : "1px solid transparent",
                    }}
                  >
                    <span style={{
                      width: 15, height: 15, borderRadius: "50%", flexShrink: 0,
                      border: active ? `4px solid ${colors[v]}` : "1.5px solid #c8d8de",
                      background: "#fff",
                    }} />
                    <span style={{ fontSize: 12, fontWeight: active ? 700 : 500, color: active ? colors[v] : "#2d4a55" }}>{labels[v]}</span>
                  </label>
                );
              })}
            </div>

            {/* Export */}
            <div style={{ background: "#f7fafb", borderRadius: 14, padding: 12, border: "1px solid #e4edf1" }}>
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
                    {/* accent col */}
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
                          {/* accent bar cell */}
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

                          {/* Dept */}
                          <td className="ib-hide-mobile" style={{ padding: "13px 18px" }}>
                            <span style={{
                              display: "inline-flex", alignItems: "center", gap: 5,
                              fontSize: 11, fontWeight: 700, color: ds.text,
                              background: ds.bg, borderRadius: 999, padding: "3px 9px",
                              maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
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
                            ) : s.avail === "busy" ? (
                              <span style={{
                                display: "inline-flex", alignItems: "center", gap: 5,
                                padding: "3px 10px", borderRadius: 999,
                                background: "rgba(208,0,38,0.06)",
                                border: "1px solid rgba(208,0,38,0.18)",
                                color: "#A8001E", fontSize: 11, fontWeight: 700,
                                fontFamily: "'Lexend',sans-serif", whiteSpace: "nowrap",
                              }}>
                                <span style={{ width: 5, height: 5, background: "#D00026", borderRadius: "50%" }} />
                                Busy
                              </span>
                            ) : (
                              <span style={{
                                display: "inline-flex", alignItems: "center", gap: 5,
                                padding: "3px 10px", borderRadius: 999,
                                background: "#f7fafb",
                                color: "#94aab5", fontSize: 11, fontWeight: 700,
                                fontFamily: "'Lexend',sans-serif", whiteSpace: "nowrap",
                              }}>
                                <span style={{ width: 5, height: 5, background: "#c8d8de", borderRadius: "50%" }} />
                                Unknown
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
              }}>
                <span style={{ fontSize: 11, color: "#94aab5", fontFamily: "'Lexend',sans-serif" }}>
                  Page {page} of {totalPages}
                </span>
                <div style={{ display: "flex", gap: 4 }}>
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