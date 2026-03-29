"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function AvailabilityPage() {
  const [status, setStatus] = useState("available");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("Exams");
  const [customReason, setCustomReason] = useState("");
  const [netid, setNetid] = useState<string | null>(null);

  // 🔥 get user
  useEffect(() => {
    const stored = localStorage.getItem("studentData");
    if (stored) {
      const parsed = JSON.parse(stored);
      setNetid(parsed?.timetable?.student_info?.registration_number);
    }
  }, []);

  // 🔥 save
  const handleSave = async () => {
    if (!netid) return;

    const payload = {
      status,
      startDate,
      endDate,
      reason,
      customReason,
    };

    const { data: existing } = await supabase
      .from("availability")
      .select("*")
      .eq("netid", netid)
      .maybeSingle();

    if (existing) {
      await supabase
        .from("availability")
        .update({ data: payload })
        .eq("netid", netid);
    } else {
      await supabase.from("availability").insert([
        {
          netid,
          data: payload,
        },
      ]);
    }

    alert("Status Updated!");
  };

  return (
    <div className="grid grid-cols-12 gap-6">
      
      {/* 🔹 LEFT PANEL */}
      <div className="col-span-8 bg-white rounded-2xl p-6 shadow-sm">
        
        <h1 className="text-2xl font-bold mb-2">Status Control</h1>
        <p className="text-gray-500 text-sm mb-6">
          Manage your visibility. Set yourself as "Not Available" to hide your profile.
        </p>

        {/* Status Toggle */}
        <div className="mb-6">
          <p className="text-xs text-gray-400 mb-2">CURRENT STATUS</p>

          <div className="flex gap-3">
            <button
              onClick={() => setStatus("available")}
              className={`px-4 py-2 rounded-lg border ${
                status === "available"
                  ? "border-teal-600 text-teal-700 bg-teal-50"
                  : "bg-gray-100 text-gray-500"
              }`}
            >
              ● Available
            </button>

            <button
              onClick={() => setStatus("not_available")}
              className={`px-4 py-2 rounded-lg ${
                status === "not_available"
                  ? "bg-gray-300"
                  : "bg-gray-100 text-gray-500"
              }`}
            >
              ● Not Available
            </button>
          </div>
        </div>

        {/* Date Inputs */}
        <div className="mb-6 grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-gray-400 mb-1">Start Date</p>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full p-2 border rounded-lg"
            />
          </div>

          <div>
            <p className="text-xs text-gray-400 mb-1">End Date</p>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full p-2 border rounded-lg"
            />
          </div>
        </div>

        {/* Reason */}
        <div className="mb-6">
          <p className="text-xs text-gray-400 mb-1">Reason for Absence</p>

          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full p-2 border rounded-lg"
          >
            <option>Exams</option>
            <option>Personal</option>
            <option>Health</option>
          </select>
        </div>

        {/* Custom Reason */}
        <div className="mb-6">
          <p className="text-xs text-gray-400 mb-1">Custom Reason</p>

          <textarea
            placeholder="Provide more context..."
            value={customReason}
            onChange={(e) => setCustomReason(e.target.value)}
            className="w-full p-3 border rounded-lg"
          />
        </div>

        {/* Button */}
        <button
          onClick={handleSave}
          className="w-full bg-teal-700 text-white py-3 rounded-xl font-semibold hover:bg-teal-800"
        >
          Update Status →
        </button>
      </div>

      {/* 🔹 RIGHT PANEL */}
      <div className="col-span-4 space-y-4">
        
        {/* Last Active */}
        <div className="bg-teal-800 text-white p-4 rounded-2xl">
          <p className="text-xs opacity-70">Last Active Period</p>
          <h3 className="text-lg font-semibold mt-1">
            Exam Preparation
          </h3>
        </div>

        {/* Guidelines */}
        <div className="bg-white p-4 rounded-2xl shadow-sm">
          <h3 className="font-semibold mb-2">Platform Guidelines</h3>

          <ul className="text-sm text-gray-500 space-y-2">
            <li>• Unavailable users won't appear in search</li>
            <li>• Status auto resets after end date</li>
            <li>• Requests pause when inactive</li>
          </ul>
        </div>

        {/* Bottom Card */}
        <div className="bg-gray-100 p-4 rounded-2xl text-gray-600">
          Focus on what matters.
        </div>

      </div>
    </div>
  );
}