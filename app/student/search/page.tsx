"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { StudentRow } from "@/lib/availability";
import StudentCard from "@/components/StudentCard";

export default function DirectoryPage() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [search, setSearch] = useState("");

  // 🔥 Fetch students
  useEffect(() => {
    const fetchStudents = async () => {
      if (!supabase) {
        setStudents([]);
        return;
      }

      const { data } = await supabase.from("students").select("*");
      setStudents((data as StudentRow[]) || []);
    };

    fetchStudents();
  }, []);

  // 🔥 Filter logic
  const filtered = students.filter((student) => {
    const info = student?.data?.timetable?.student_info;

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
          className="flex-1 px-4 py-2 border rounded-full bg-gray-50"
        />

        <button className="bg-teal-600 text-white px-4 rounded-lg">
          Find Peers
        </button>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-3 gap-4">
        {filtered.map((student) => (
          <StudentCard key={student.netid} student={student} />
        ))}
      </div>
    </div>
  );
}
