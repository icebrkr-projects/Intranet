import React from 'react';
import { 
  Book, Zap, Target, Clock, 
  TrendingUp, Download, Search, Bell, HelpCircle, ChevronRight 
} from 'lucide-react';
import data from "../../dummy.json";

export default function AdminDashboard() {
  // Safe data access
  const attendanceData = data?.attendance?.attendance || {};
  const coursesObj = attendanceData?.courses || {};
  const courses = Object.values(coursesObj);

  // Stats Logic
  const totalCourses = courses.length;
  const avgAttendance = attendanceData.overall_attendance || "0";
  const totalHours = courses.reduce((acc: number, c: any) => acc + (c.hours_conducted || 0), 0);
  const totalAbsent = courses.reduce((acc: number, c: any) => acc + (c.hours_absent || 0), 0);
  
  // Find top performing
  const topCourse = courses.length > 0 
    ? courses.reduce((prev: any, curr: any) => curr.attendance_percentage > prev.attendance_percentage ? curr : prev)
    : null;

  return (
    <div className="p-6 lg:p-10 bg-[#F8FAFC] min-h-screen space-y-10">
      
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold text-[#0F172A]">Dashboard Overview</h1>
          <p className="text-slate-500 mt-1">Monitoring student academic performance in real-time.</p>
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50">
            <TrendingUp className="w-4 h-4" /> Last 30 Days
          </button>
          <button className="flex items-center gap-2 px-5 py-2.5 bg-[#1E293B] rounded-xl text-sm font-semibold text-white shadow-sm hover:bg-slate-800">
            <Download className="w-4 h-4" /> Export Report
          </button>
        </div>
      </div>

      {/* TOP STATS CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="TOTAL COURSES" value={totalCourses} icon={Book} badge="+4%" />
        <StatCard title="AVG ATTENDANCE" value={`${avgAttendance}%`} icon={Zap} badge="LIVE" />
        <StatCard title="TOP PERFORMING" value={topCourse?.course_title.split(" ")[0] || "N/A"} icon={Target} />
        <StatCard title="TOTAL HOURS" value={totalHours} icon={Clock} />
      </div>

      {/* MIDDLE SECTION: TREND & DISTRIBUTION */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Attendance Trend Chart */}
        <div className="lg:col-span-2 bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm">
          <div className="mb-10">
            <h3 className="text-xl font-bold text-[#0F172A]">Attendance Trend</h3>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Per Course Percentage</p>
          </div>
          <div className="flex items-end justify-between h-64 px-4 relative">
            {courses.map((c: any, i: number) => (
              <div key={i} className="flex-1 flex flex-col items-center group">
                <div className="w-full flex justify-center items-end h-full px-2 md:px-4">
                    <div 
                      className="w-full bg-[#F1F5F9] rounded-full relative overflow-hidden group-hover:bg-slate-200 transition-colors"
                      style={{ height: '100%' }}
                    >
                        <div 
                          className="absolute bottom-0 w-full bg-[#1E293B] rounded-full transition-all duration-700 ease-out"
                          style={{ height: `${c.attendance_percentage}%` }}
                        >
                            <div className="absolute top-2 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 bg-[#1E293B] text-white text-[10px] py-1 px-2 rounded-md shadow-xl -translate-y-full">
                                {c.attendance_percentage}%
                            </div>
                        </div>
                    </div>
                </div>
                <span className="text-[10px] font-bold text-slate-400 mt-6 uppercase tracking-tighter">
                  {c.course_title.substring(0, 3)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Domain Distribution Card */}
        <div className="bg-[#1E293B] p-8 rounded-[2rem] text-white flex flex-col justify-between shadow-2xl shadow-slate-200">
          <div>
            <h3 className="text-xl font-bold">Domain Distribution</h3>
            <p className="text-slate-400 text-sm mt-1">Overall academic engagement metrics</p>
            
            <div className="mt-10">
                <div className="flex justify-between text-xs font-bold uppercase tracking-widest mb-3">
                    <span>Attendance Rate</span>
                    <span className="text-cyan-400">{avgAttendance}%</span>
                </div>
                <div className="h-2 w-full bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-cyan-400 rounded-full" style={{ width: `${avgAttendance}%` }} />
                </div>
            </div>

            <div className="grid grid-cols-2 gap-4 mt-10">
                <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700/50">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Absent</p>
                    <p className="text-xl font-bold mt-1">{totalAbsent}h</p>
                </div>
                <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700/50">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Conducted</p>
                    <p className="text-xl font-bold mt-1">{totalHours}h</p>
                </div>
            </div>
          </div>
          
          <button className="mt-8 w-full py-4 bg-slate-800/50 hover:bg-slate-700 border border-slate-700 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 transition-all">
            VIEW DETAILED INSIGHTS <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* RECENT ACADEMIC ACTIVITY GRID */}
      <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm">
        <div className="flex justify-between items-center mb-10">
          <h3 className="text-xl font-bold text-[#0F172A]">Recent Academic Activity</h3>
          <button className="text-xs font-bold text-slate-400 uppercase tracking-widest hover:text-slate-600 transition-colors">View History</button>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
          {courses.map((c: any, i: number) => (
            <div key={i} className="flex items-center justify-between group">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#64748B] font-bold text-sm">
                  {c.course_title.charAt(0)}
                </div>
                <div>
                  <h4 className="font-bold text-[#1E293B] text-sm group-hover:text-blue-600 transition-colors">{c.course_title}</h4>
                  <p className="text-[10px] font-bold text-slate-400 uppercase mt-0.5">{c.faculty_name}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-black text-[#1E293B]">{c.attendance_percentage}%</p>
                <div className="h-1 w-16 bg-slate-100 rounded-full mt-2 overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${c.attendance_percentage}%` }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Reusable Stat Card Component
function StatCard({ title, value, icon: Icon, badge }: any) {
  return (
    <div className="bg-white p-6 rounded-[1.5rem] border border-slate-100 shadow-sm flex flex-col justify-between min-h-[160px]">
      <div className="flex justify-between items-start">
        <div className="p-3 bg-[#F8FAFC] border border-slate-100 rounded-2xl text-slate-600">
          <Icon className="w-5 h-5" />
        </div>
        {badge && (
          <span className={`text-[10px] font-bold px-2 py-1 rounded-lg uppercase ${badge === 'LIVE' ? 'bg-cyan-50 text-cyan-600' : 'bg-emerald-50 text-emerald-600'}`}>
            {badge}
          </span>
        )}
      </div>
      <div>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{title}</p>
        <h2 className="text-3xl font-black text-[#0F172A] mt-1">{value}</h2>
      </div>
    </div>
  );
}