"use client";

import { useMemo, useState } from "react";

import { getStoredStudentData, type StudentDataBlob } from "@/lib/student-data";

export default function TimetablePage() {
  const [weekOffset, setWeekOffset] = useState(0);
  const data = useMemo<StudentDataBlob | null>(() => getStoredStudentData(), []);

  if (!data) {
    return <p className="p-6">Loading...</p>;
  }

  const timetable = data?.timetable;

  // 🔥 Slot → Day Mapping
  const slotToDayMap: Record<string, string> = {
    A: "Monday",
    B: "Tuesday",
    C: "Wednesday",
    D: "Thursday",
    F: "Friday",
    G: "Monday",
    "P41-P42-": "Tuesday",
    "P37-P38-": "Thursday",
    "L51-L52-": "Wednesday",
  };

  // 🔥 Group Courses
  const courses = timetable?.courses || [];

  const groupedByDay: Record<string, Array<Record<string, unknown>>> = {
    Monday: [],
    Tuesday: [],
    Wednesday: [],
    Thursday: [],
    Friday: [],
  };

  (courses as Array<Record<string, unknown>>).forEach((course) => {
    const day = slotToDayMap[String(course.slot ?? "")];
    if (day) groupedByDay[day].push(course);
  });

  // 🔥 Badge Style
  const getBadgeStyle = (type: string) => {
    if (
      type?.toLowerCase().includes("lab") ||
      type?.toLowerCase().includes("practical")
    ) {
      return "bg-blue-100 text-blue-600";
    }
    return "bg-green-100 text-green-600";
  };

  return (
    <div className="space-y-6">
      
      {/* 🔹 TOP SECTION */}
      <div>
        {/* Header + Controls */}
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-xl font-semibold">
            Weekly Schedule{" "}
            <span className="text-sm text-gray-400">
              {weekOffset === 0 ? "(Current)" : `(Offset: ${weekOffset})`}
            </span>
          </h1>

          <div className="flex gap-2">
            <button
              onClick={() => setWeekOffset((prev) => prev - 1)}
              className="px-3 py-1 bg-gray-100 rounded-lg text-sm hover:bg-gray-200"
            >
              Prev
            </button>

            <button
              onClick={() => setWeekOffset(0)}
              className="px-3 py-1 bg-teal-600 text-white rounded-lg text-sm shadow"
            >
              Today
            </button>

            <button
              onClick={() => setWeekOffset((prev) => prev + 1)}
              className="px-3 py-1 bg-gray-100 rounded-lg text-sm hover:bg-gray-200"
            >
              Next
            </button>
          </div>
        </div>

        {/* Timetable Grid */}
        <div className="grid grid-cols-5 gap-4">
          {Object.entries(groupedByDay).map(([day, courses]) => (
            <div key={day} className="space-y-3">
              
              {/* Day Title */}
              <h2 className="text-sm font-semibold text-gray-600">
                {day}
              </h2>

              {/* Cards */}
              {courses.length === 0 ? (
                <div className="bg-white rounded-xl p-6 text-center text-gray-400 shadow-sm">
                  No Classes
                </div>
              ) : (
                courses.map((course, idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition border-l-4 border-teal-500"
                  >
                    {/* Top Row */}
                    <div className="flex justify-between mb-2">
                      <span className="text-xs text-gray-400">
                        {course.slot}
                      </span>

                      <span
                        className={`text-xs px-2 py-1 rounded-full ${getBadgeStyle(
                          course.course_type
                        )}`}
                      >
                        {course.course_type}
                      </span>
                    </div>

                    {/* Title */}
                    <h3 className="text-sm font-semibold text-gray-800">
                      {course.course_title}
                    </h3>

                    {/* Room */}
                    <p className="text-xs text-gray-500">
                      {course.room_no || "No Room"}
                    </p>

                    {/* Faculty */}
                    <p className="text-xs text-gray-400">
                      {course.faculty_name}
                    </p>
                  </div>
                ))
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 🔹 BOTTOM SECTION */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        {/* Academic Spotlight */}
        <div className="bg-white rounded-2xl p-4 shadow-sm">
          <h3 className="font-semibold mb-2">Academic Spotlight</h3>
          <p className="text-sm text-gray-600">
            Stay consistent with your coursework and aim for higher attendance this week 📚
          </p>
        </div>

        {/* Deadlines */}
        <div className="bg-white rounded-2xl p-4 shadow-sm">
          <h3 className="font-semibold mb-2">Upcoming Deadlines</h3>

          <div className="space-y-2 text-sm">
            <div className="p-2 bg-gray-50 rounded-lg">
              📌 Assignment Submission
            </div>
            <div className="p-2 bg-gray-50 rounded-lg">
              📌 Lab Record Check
            </div>
            <div className="p-2 bg-gray-50 rounded-lg">
              📌 Internal Exam
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
