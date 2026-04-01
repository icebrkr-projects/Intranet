"use client";

import React, { useEffect, useState } from 'react';
import { 
  Book, Zap, Target, Clock, 
  TrendingUp, Download, Search, Bell, HelpCircle, ChevronRight 
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import SchedulingCalendar from '@/components/SchedulingCalendar';
import MeetingCalendar from '@/components/MeetingCalendar';

export default function AdminDashboard() {
  const [courses, setCourses] = useState<any[]>([]);
  const [overallAttendance, setOverallAttendance] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      if (!supabase) return;

      const { data: students } = await supabase.from('students').select('data');
      if (!students) return;

      const courseMap: Record<string, { attendance_percentages: number[], hours_conducted: number, hours_absent: number, faculty_name: string }> = {};
      let totalAttendance = 0;
      let attendanceCount = 0;

      students.forEach(student => {
        const attendanceData = student.data?.attendance?.attendance;
        if (attendanceData?.courses && Array.isArray(attendanceData.courses)) {
          attendanceData.courses.forEach((course: any) => {
            const title = course.course_title;
            if (!courseMap[title]) {
              courseMap[title] = { attendance_percentages: [], hours_conducted: 0, hours_absent: 0, faculty_name: course.faculty_name };
            }
            courseMap[title].attendance_percentages.push(course.attendance_percentage);
            courseMap[title].hours_conducted += course.hours_conducted || 0;
            courseMap[title].hours_absent += course.hours_absent || 0;
          });
          if (attendanceData.overall_attendance) {
            totalAttendance += parseFloat(attendanceData.overall_attendance);
            attendanceCount++;
          }
        }
      });

      const aggregatedCourses = Object.entries(courseMap).map(([title, data]) => ({
        course_title: title,
        faculty_name: data.faculty_name,
        attendance_percentage: data.attendance_percentages.reduce((a, b) => a + b, 0) / data.attendance_percentages.length,
        hours_conducted: data.hours_conducted,
        hours_absent: data.hours_absent,
      }));

      setCourses(aggregatedCourses);
      setOverallAttendance(attendanceCount > 0 ? totalAttendance / attendanceCount : 0);
      setLoading(false);
    }

    fetchData();
  }, []);

  if (loading) {
    return <div className="p-6 lg:p-10 min-h-screen flex items-center justify-center" style={{ background: "#fafafa" }}>
      <div>Loading dashboard...</div>
    </div>;
  }

  // Stats Logic
  const totalCourses = courses.length;
  const avgAttendance = overallAttendance.toFixed(1);
  const totalHours = courses.reduce((acc: number, c: any) => acc + (c.hours_conducted || 0), 0);
  const totalAbsent = courses.reduce((acc: number, c: any) => acc + (c.hours_absent || 0), 0);
  
  // Find top performing
  const topCourse = courses.length > 0 
    ? courses.reduce((prev: any, curr: any) => curr.attendance_percentage > prev.attendance_percentage ? curr : prev)
    : null;

  return (
    <div className="p-6 lg:p-10 min-h-screen space-y-10" style={{ background: "#fafafa" }}>
      
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold" style={{ color: "#262626" }}>Dashboard Overview</h1>
          <p className="text-slate-500 mt-1">Monitoring student academic performance in real-time.</p>
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-5 py-2.5 bg-white border rounded-xl text-sm font-semibold shadow-sm" style={{ borderColor: "#d5d5d5", color: "#505050" }}>
            <TrendingUp className="w-4 h-4" /> Last 30 Days
          </button>
          <button className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white shadow-sm" style={{ background: "linear-gradient(135deg, var(--green-700), var(--green-500))" }}>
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
            <h3 className="text-xl font-bold" style={{ color: "#262626" }}>Attendance Trend</h3>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Per Course Percentage</p>
          </div>
          <div className="flex items-end justify-between h-64 px-4 relative">
            {courses.map((c: any, i: number) => (
              <div key={i} className="flex-1 flex flex-col items-center group">
                <div className="w-full flex justify-center items-end h-full px-2 md:px-4">
                    <div 
                      className="w-full rounded-full relative overflow-hidden transition-colors" style={{ height: '100%', background: 'var(--green-100)' }}
                    >
                        <div 
                          className="absolute bottom-0 w-full rounded-full transition-all duration-700 ease-out" style={{ height: `${c.attendance_percentage}%`, background: 'linear-gradient(to top, var(--green-700), var(--green-500))' }}
                        >
                            <div className="absolute top-2 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 text-white text-[10px] py-1 px-2 rounded-md shadow-xl -translate-y-full" style={{ background: "var(--green-700)" }}>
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
        <div className="p-8 rounded-[2rem] text-white flex flex-col justify-between shadow-2xl" style={{ background: "linear-gradient(135deg, var(--green-700), var(--green-500))" }}>
          <div>
            <h3 className="text-xl font-bold">Domain Distribution</h3>
            <p className="text-slate-100 text-sm mt-1">Overall academic engagement metrics</p>
            
            <div className="mt-10">
                <div className="flex justify-between text-xs font-bold uppercase tracking-widest mb-3">
                    <span>Attendance Rate</span>
                    <span style={{ color: "rgba(255,255,255,0.95)" }}>{avgAttendance}%</span>
                </div>
                <div className="h-2 w-full rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.25)" }}>
                    <div className="h-full rounded-full" style={{ width: `${avgAttendance}%`, background: "var(--green-100)" }} />
                </div>
            </div>

            <div className="grid grid-cols-2 gap-4 mt-10">
                <div className="p-4 rounded-2xl border" style={{ background: "rgba(255,255,255,0.1)", borderColor: "rgba(255,255,255,0.15)" }}>
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Absent</p>
                    <p className="text-xl font-bold mt-1">{totalAbsent}h</p>
                </div>
                <div className="p-4 rounded-2xl border" style={{ background: "rgba(255,255,255,0.1)", borderColor: "rgba(255,255,255,0.15)" }}>
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Conducted</p>
                    <p className="text-xl font-bold mt-1">{totalHours}h</p>
                </div>
            </div>
          </div>
          
          <button className="mt-8 w-full py-4 border rounded-2xl text-sm font-bold flex items-center justify-center gap-2 transition-all" style={{ background: "rgba(255,255,255,0.1)", borderColor: "rgba(255,255,255,0.2)" }}>
            VIEW DETAILED INSIGHTS <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* RECENT ACADEMIC ACTIVITY GRID */}
      <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm">
        <div className="flex justify-between items-center mb-10">
          <h3 className="text-xl font-bold" style={{ color: "#262626" }}>Recent Academic Activity</h3>
          <button className="text-xs font-bold text-slate-400 uppercase tracking-widest hover:text-slate-600 transition-colors">View History</button>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
          {courses.map((c: any, i: number) => (
            <div key={i} className="flex items-center justify-between group">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-sm" style={{ background: "#eaeaea", color: "#505050" }}>
                  {c.course_title.charAt(0)}
                </div>
                <div>
                  <h4 className="font-bold text-sm transition-colors" style={{ color: "#262626" }}>{c.course_title}</h4>
                  <p className="text-[10px] font-bold text-slate-400 uppercase mt-0.5">{c.faculty_name}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-black" style={{ color: "#262626" }}>{c.attendance_percentage}%</p>
                <div className="h-1 w-16 bg-slate-100 rounded-full mt-2 overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${c.attendance_percentage}%`, background: "var(--green-600)" }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* MEETING CALENDAR */}
      <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm">
        <div className="mb-10">
          <h3 className="text-xl font-bold" style={{ color: "#262626" }}>Meeting Calendar</h3>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Schedule and manage meetings</p>
        </div>
        <MeetingCalendar />
      </div>

    </div>
  );
}

// Reusable Stat Card Component
function StatCard({ title, value, icon: Icon, badge }: any) {
  return (
    <div className="bg-white p-6 rounded-[1.5rem] border border-slate-100 shadow-sm flex flex-col justify-between min-h-[160px]">
      <div className="flex justify-between items-start">
        <div className="p-3 border rounded-2xl" style={{ background: "var(--green-50)", borderColor: "var(--green-200)", color: "var(--green-700)" }}>
          <Icon className="w-5 h-5" />
        </div>
        {badge && (
          <span className={`text-[10px] font-bold px-2 py-1 rounded-lg uppercase ${badge === 'LIVE' ? '' : ''}`} style={{ background: badge === 'LIVE' ? 'var(--green-100)' : 'var(--green-50)', color: badge === 'LIVE' ? 'var(--green-700)' : 'var(--green-600)' }}>
            {badge}
          </span>
        )}
      </div>
      <div>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{title}</p>
        <h2 className="text-3xl font-black mt-1" style={{ color: "#262626" }}>{value}</h2>
      </div>
    </div>
  );
}