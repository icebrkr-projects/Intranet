"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { StudentRow } from "@/lib/availability";
import type { StudentProfileRecord } from "@/lib/student-profile";
import StudentCard from "@/components/StudentCard";

export default function DirectoryPage() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [profiles, setProfiles] = useState<Record<string, StudentProfileRecord>>({});
  const [search, setSearch] = useState("");

  // 🔥 Fetch students & profiles
  useEffect(() => {
    const fetchData = async () => {
      if (!supabase) {
        setStudents([]);
        return;
      }

      const [studentsRes, profilesRes] = await Promise.all([
        supabase.from("students").select("*"),
        supabase.from("student_profiles").select("*")
      ]);

      setStudents((studentsRes.data as StudentRow[]) || []);

      const profileMap: Record<string, StudentProfileRecord> = {};
      if (profilesRes.data) {
        (profilesRes.data as StudentProfileRecord[]).forEach((p) => {
          if (p.registration_number) profileMap[p.registration_number] = p;
        });
      }
      setProfiles(profileMap);
    };

    fetchData();
  }, []);

  // 🔥 Filter logic
  const filtered = students.filter((student) => {
    const info = student?.data?.timetable?.student_info || student?.data?.attendance?.student_info;

    const name = info?.name?.toLowerCase() || "";
    const dept = info?.department?.toLowerCase() || "";

    return (
      name.includes(search.toLowerCase()) ||
      dept.includes(search.toLowerCase())
    );
  });

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <h1 className="text-xl font-semibold">Student Directory</h1>

      {/* Search Bar */}
      <div className="flex gap-3">
        <input
          type="text"
          placeholder="Search by name, department..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 px-4 py-2 border rounded-full bg-gray-50 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-800"
        />

        <button className="bg-neutral-800 font-semibold text-white px-5 rounded-full hover:bg-neutral-900 transition">
          Find Peers
        </button>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((student) => {
          const info = student?.data?.timetable?.student_info || student?.data?.attendance?.student_info;
          const regNo = info?.registration_number;
          return <StudentCard key={student.netid} student={student} profile={regNo ? profiles[regNo] : undefined} />;
        })}
      </div>
    </div>
  );
}
