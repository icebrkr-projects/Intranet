"use client";

import React from "react";
import {
  Users,
  CalendarCheck,
  Download,
  ChevronRight,
  Zap,
  Target,
  Code2,
  Plus,
  Upload,
} from "lucide-react";

// ── Types ──────────────────────────────────────────────────────────────────

interface StatCard {
  label: string;
  value: string;
  sub?: string;
  badge?: string;
  live?: boolean;
  icon: React.ReactNode;
}

interface DomainItem {
  name: string;
  pct: number;
  color: string;
}

interface ActivityItem {
  initials: string;
  name: string;
  action: string;
  time: string;
  color: string;
}

// ── Data ───────────────────────────────────────────────────────────────────

const stats: StatCard[] = [
  { label: "TOTAL STUDENTS",    value: "12,482", badge: "+12%",             icon: <Users size={22} /> },
  { label: "% AVAILABLE NOW",   value: "68.4%",  live: true,                icon: <Zap size={22} /> },
  { label: "TOP DOMAIN: AI/ML", value: "4,102",  sub: "Leading growth sector", icon: <Target size={22} /> },
  { label: "WEB DEVELOPMENT",   value: "3,891",  sub: "Stable performance", icon: <Code2 size={22} /> },
];

const domains: DomainItem[] = [
  { name: "AI / Machine Learning", pct: 38, color: "#e55a3c" },
  { name: "Web Development",       pct: 24, color: "#e55a3c" },
  { name: "Data Science",          pct: 18, color: "#94a3b8" },
  { name: "Cybersecurity",         pct: 12, color: "#94a3b8" },
];

const weekData     = [72, 85, 91, 68, 74, 62, 95];
const weekDataPrev = [65, 90, 80, 75, 80, 72, 88];
const weekLabels   = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

const activities: ActivityItem[] = [
  { initials: "JS", name: "Julia Simmons",     action: "Switched domain to AI/ML Research",         time: "2M AGO",  color: "#1a3244" },
  { initials: "MA", name: "Marcus Aurelius",   action: 'Completed "Advanced Neural Nets" Path',      time: "15M AGO", color: "#2d6a8f" },
  { initials: "S4", name: "System Cluster #4", action: "Auto-rebalanced student availability nodes", time: "1H AGO",  color: "#1a3244" },
];

// ── Sub-components ─────────────────────────────────────────────────────────

function StatsRow() {
  return (
    <div className="stats-row">
      {stats.map((s) => (
        <div key={s.label} className="stat-card">
          <div className="stat-header">
            {s.icon}
            {s.badge && <span className="stat-badge">{s.badge}</span>}
            {s.live && (
              <span className="live-badge">
                <span className="live-dot" /> LIVE
              </span>
            )}
          </div>
          <div className="stat-label">{s.label}</div>
          <div className="stat-value">{s.value}</div>
          {s.sub && <div className="stat-sub">{s.sub}</div>}
        </div>
      ))}
    </div>
  );
}

function AvailabilityChart() {
  const maxVal = Math.max(...weekData, ...weekDataPrev);
  return (
    <div className="chart-card">
      <div className="chart-header">
        <div>
          <div className="chart-title">Availability Trend</div>
          <div className="chart-sub">Daily student activity peaks</div>
        </div>
        <div className="chart-legend">
          <span className="legend-dot dark" /><span className="legend-label">This Week</span>
          <span className="legend-dot light" /><span className="legend-label">Last Week</span>
        </div>
      </div>
      <div className="bar-chart">
        {weekLabels.map((label, i) => (
          <div key={label} className="bar-group">
            <div className="bars">
              <div className="bar prev" style={{ height: `${(weekDataPrev[i] / maxVal) * 100}%` }} />
              <div className="bar curr" style={{ height: `${(weekData[i]     / maxVal) * 100}%` }} />
            </div>
            <div className="bar-label">{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function DomainDistribution() {
  return (
    <div className="domain-card">
      <div className="domain-title">Domain Distribution</div>
      <div className="domain-sub">Top performing student categories</div>
      <div className="domain-list">
        {domains.map((d) => (
          <div key={d.name} className="domain-item">
            <div className="domain-row">
              <span className="domain-name">{d.name}</span>
              <span className="domain-pct">{d.pct}%</span>
            </div>
            <div className="domain-track">
              <div className="domain-fill" style={{ width: `${d.pct * 2.5}%`, background: d.color }} />
            </div>
          </div>
        ))}
      </div>
      <button className="insights-btn">VIEW DETAILED INSIGHTS <ChevronRight size={14} /></button>
    </div>
  );
}

function RecentActivity() {
  return (
    <div className="activity-card">
      <div className="activity-header">
        <div className="activity-title">Recent Academic Activity</div>
        <button className="view-history">View History</button>
      </div>
      <div className="activity-list">
        {activities.map((a) => (
          <div key={a.name} className="activity-item">
            <div className="activity-avatar" style={{ background: a.color }}>{a.initials}</div>
            <div className="activity-content">
              <div className="activity-name">{a.name}</div>
              <div className="activity-action">{a.action}</div>
            </div>
            <div className="activity-time">{a.time}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function RecruitmentPanel() {
  return (
    <div className="recruit-card">
      <div className="recruit-plus"><Plus size={22} color="white" /></div>
      <div className="recruit-title">New Recruitment?</div>
      <div className="recruit-sub">Instantly onboard new student clusters to the network.</div>
      <button className="recruit-btn"><Users size={15} /> Add Single Student</button>
      <button className="recruit-btn"><Upload size={15} /> Bulk Import (CSV)</button>
    </div>
  );
}

// ── Page ───────────────────────────────────────────────────────────────────

export default function AdminDashboard() {
  return (
    <>
      <style>{`
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        .layout {
          min-height: 100vh;
          background: #eef0f4;
          font-family: 'DM Sans', sans-serif;
        }

        /* ── PAGE BODY ── */
        .page-body { padding: 28px 28px 36px; }
        .page-header {
          display: flex; align-items: flex-start; justify-content: space-between;
          margin-bottom: 24px; flex-wrap: wrap; gap: 12px;
        }
        .page-title    { font-size: 26px; font-weight: 800; color: #0f1e2d; letter-spacing: -0.5px; }
        .page-subtitle { font-size: 13px; color: #64748b; margin-top: 3px; }
        .header-actions { display: flex; align-items: center; gap: 10px; }
        .btn-outline {
          display: flex; align-items: center; gap: 6px;
          padding: 8px 14px; border: 1px solid #dde2ea; border-radius: 8px;
          background: #fff; font-size: 13px; font-weight: 500; color: #334155;
          cursor: pointer; transition: background 0.15s;
        }
        .btn-outline:hover { background: #e8edf3; }
        .btn-primary {
          display: flex; align-items: center; gap: 6px;
          padding: 8px 16px; border: none; border-radius: 8px;
          background: #1a3244; color: #fff; font-size: 13px; font-weight: 600;
          cursor: pointer; transition: background 0.15s;
        }
        .btn-primary:hover { background: #0f1e2d; }

        /* ── STATS ── */
        .stats-row {
          display: grid; grid-template-columns: repeat(4, 1fr);
          gap: 16px; margin-bottom: 20px;
        }
        @media (max-width: 900px) { .stats-row { grid-template-columns: repeat(2,1fr); } }
        @media (max-width: 500px) { .stats-row { grid-template-columns: 1fr; } }
        .stat-card { background: #fff; border-radius: 14px; padding: 20px; border: 1px solid #e8edf3; }
        .stat-header { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; color: #64748b; }
        .stat-badge {
          padding: 2px 8px; background: #dcfce7; color: #16a34a;
          font-size: 11px; font-weight: 700; border-radius: 20px; margin-left: auto;
        }
        .live-badge {
          display: flex; align-items: center; gap: 4px;
          padding: 2px 8px; background: #f0fdf4; color: #16a34a;
          font-size: 11px; font-weight: 600; border-radius: 20px; margin-left: auto;
        }
        .live-dot {
          width: 6px; height: 6px; background: #22c55e; border-radius: 50%;
          animation: pulse 1.5s infinite;
        }
        @keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:0.4; } }
        .stat-label { font-size: 10.5px; font-weight: 600; letter-spacing: 0.06em; color: #94a3b8; margin-bottom: 4px; }
        .stat-value { font-size: 28px; font-weight: 800; color: #0f1e2d; letter-spacing: -0.5px; line-height: 1; }
        .stat-sub   { font-size: 11px; color: #94a3b8; margin-top: 4px; }

        /* ── MIDDLE ROW ── */
        .middle-row {
          display: grid; grid-template-columns: 1fr 280px;
          gap: 16px; margin-bottom: 20px;
        }
        @media (max-width: 860px) { .middle-row { grid-template-columns: 1fr; } }

        .chart-card { background: #fff; border-radius: 14px; padding: 22px; border: 1px solid #e8edf3; }
        .chart-header {
          display: flex; align-items: flex-start; justify-content: space-between;
          margin-bottom: 20px; flex-wrap: wrap; gap: 10px;
        }
        .chart-title { font-size: 16px; font-weight: 700; color: #0f1e2d; }
        .chart-sub   { font-size: 12px; color: #94a3b8; margin-top: 2px; }
        .chart-legend { display: flex; align-items: center; gap: 8px; }
        .legend-dot { width: 10px; height: 10px; border-radius: 50%; }
        .legend-dot.dark  { background: #1a3244; }
        .legend-dot.light { background: #c8d4df; }
        .legend-label { font-size: 12px; color: #64748b; margin-right: 6px; }
        .bar-chart { display: flex; align-items: flex-end; gap: 10px; height: 180px; }
        .bar-group { flex: 1; display: flex; flex-direction: column; align-items: center; height: 100%; gap: 8px; }
        .bars { flex: 1; width: 100%; display: flex; align-items: flex-end; gap: 3px; }
        .bar { flex: 1; border-radius: 5px 5px 0 0; transition: height 0.4s ease; }
        .bar.curr { background: #1a3244; }
        .bar.prev { background: #d1dbe6; }
        .bar-label { font-size: 10px; font-weight: 600; letter-spacing: 0.04em; color: #94a3b8; }

        .domain-card { background: #1a3244; border-radius: 14px; padding: 22px; color: white; }
        .domain-title { font-size: 16px; font-weight: 700; color: #fff; margin-bottom: 4px; }
        .domain-sub   { font-size: 12px; color: #94a3b8; margin-bottom: 18px; }
        .domain-list  { display: flex; flex-direction: column; gap: 14px; margin-bottom: 20px; }
        .domain-row   { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
        .domain-name  { font-size: 13px; font-weight: 500; color: #e2e8f0; }
        .domain-pct   { font-size: 13px; font-weight: 700; color: #fff; }
        .domain-track { height: 4px; background: rgba(255,255,255,0.12); border-radius: 2px; overflow: hidden; }
        .domain-fill  { height: 100%; border-radius: 2px; }
        .insights-btn {
          display: flex; align-items: center; gap: 4px;
          font-size: 11px; font-weight: 700; letter-spacing: 0.06em;
          color: #94a3b8; background: none; border: none; cursor: pointer;
          padding: 0; transition: color 0.15s;
        }
        .insights-btn:hover { color: #fff; }

        /* ── BOTTOM ROW ── */
        .bottom-row { display: grid; grid-template-columns: 1fr 280px; gap: 16px; }
        @media (max-width: 860px) { .bottom-row { grid-template-columns: 1fr; } }

        .activity-card { background: #fff; border-radius: 14px; padding: 22px; border: 1px solid #e8edf3; }
        .activity-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
        .activity-title { font-size: 16px; font-weight: 700; color: #0f1e2d; }
        .view-history { font-size: 12px; font-weight: 600; color: #64748b; background: none; border: none; cursor: pointer; }
        .view-history:hover { color: #1a3244; }
        .activity-list { display: flex; flex-direction: column; gap: 2px; }
        .activity-item {
          display: flex; align-items: center; gap: 12px;
          padding: 12px; border-radius: 10px; transition: background 0.15s;
        }
        .activity-item:hover { background: #f8f9fb; }
        .activity-avatar {
          width: 36px; height: 36px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-size: 12px; font-weight: 700; color: white; flex-shrink: 0;
        }
        .activity-content { flex: 1; }
        .activity-name   { font-size: 13.5px; font-weight: 600; color: #1a3244; }
        .activity-action { font-size: 12px; color: #64748b; margin-top: 1px; }
        .activity-time   { font-size: 11px; color: #94a3b8; font-weight: 500; white-space: nowrap; }

        .recruit-card {
          background: #f8f9fb; border: 1px solid #e8edf3; border-radius: 14px; padding: 22px;
          display: flex; flex-direction: column; align-items: center; text-align: center;
        }
        .recruit-plus {
          width: 48px; height: 48px; background: #1a3244; border-radius: 50%;
          display: flex; align-items: center; justify-content: center; margin-bottom: 14px;
        }
        .recruit-title { font-size: 16px; font-weight: 700; color: #0f1e2d; margin-bottom: 6px; }
        .recruit-sub   { font-size: 12px; color: #64748b; margin-bottom: 18px; line-height: 1.5; }
        .recruit-btn {
          display: flex; align-items: center; justify-content: center; gap: 7px;
          width: 100%; padding: 10px 14px; border-radius: 9px;
          font-size: 13px; font-weight: 600; cursor: pointer; margin-bottom: 8px;
          border: 1px solid #dde2ea; background: #fff; color: #334155;
          transition: background 0.15s, color 0.15s, border-color 0.15s;
        }
        .recruit-btn:last-child { margin-bottom: 0; }
        .recruit-btn:hover { background: #1a3244; color: #fff; border-color: #1a3244; }
      `}</style>

      <div className="layout">
        <div className="page-body">
          <div className="page-header">
            <div>
              <div className="page-title">Dashboard Overview</div>
              <div className="page-subtitle">Monitoring the student network pulse in real-time.</div>
            </div>
            <div className="header-actions">
              <button className="btn-outline">
                <CalendarCheck size={14} /> Last 30 Days
              </button>
              <button className="btn-primary">
                <Download size={14} /> Export Report
              </button>
            </div>
          </div>

          <StatsRow />

          <div className="middle-row">
            <AvailabilityChart />
            <DomainDistribution />
          </div>

          <div className="bottom-row">
            <RecentActivity />
            <RecruitmentPanel />
          </div>
        </div>
      </div>
    </>
  );
}
