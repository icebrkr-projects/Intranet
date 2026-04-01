"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const GUIDELINES = [
  'Profiles marked as Unavailable will not appear in the "Search for Tutors" directory.',
  "Your status will automatically revert to Available once the end date is reached.",
  "Pending session requests will be paused while you are inactive.",
];

export default function AvailabilityPage() {
  const [status, setStatus] = useState("available");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("Exams");
  const [customReason, setCustomReason] = useState("");
  const [netid, setNetid] = useState<string | null>(null);
  const [entries, setEntries] = useState<any[]>([]);

  // 🔥 get user
  useEffect(() => {
    const stored = localStorage.getItem("studentData");
    if (stored) {
      const parsed = JSON.parse(stored);
      setNetid(parsed?.timetable?.student_info?.registration_number);
    }
  }, []);

  // 🔥 FETCH ALL ENTRIES
  const fetchEntries = async () => {
    if (!netid) return;
    if (!supabase) return;
    const { data } = await supabase
      .from("availability")
      .select("*")
      .eq("netid", netid)
      .order("created_at", { ascending: false });
    setEntries(data || []);
  };

  useEffect(() => {
    if (netid) fetchEntries();
  }, [netid]);

  // 🔥 SAVE (INSERT ONLY)
  const handleSave = async () => {
    if (!netid) return;
    if (!supabase) {
      alert("Database connection not available. Please try again later.");
      return;
    }
    const { error } = await supabase.from("availability").insert([
      {
        netid,
        status,
        start_date: startDate,
        end_date: endDate,
        reason,
        custom_reason: customReason,
      },
    ]);
    if (error) {
      console.error(error);
      alert("Error saving");
      return;
    }
    alert("Availability added!");
    setStartDate("");
    setEndDate("");
    setCustomReason("");
    fetchEntries();
  };

  // 🔥 DELETE ENTRY
  const handleDelete = async (id: string) => {
    if (!supabase) {
      alert("Database connection not available. Please try again later.");
      return;
    }
    await supabase.from("availability").delete().eq("id", id);
    fetchEntries();
  };

  const lastEntry = entries[0];

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-6 sm:px-6 lg:px-8">

      {/* Page Header */}
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Status Control</h1>
        <p className="mt-1 text-sm text-gray-500 max-w-xl">
          Manage your visibility within the Icebrkr Network. Setting yourself as
          &lsquo;Not Available&rsquo; will temporarily hide your profile from search results and
          match suggestions.
        </p>
      </div>

      {/* Two-column layout */}
      <div className="flex flex-col lg:flex-row gap-6">

        {/* LEFT: FORM */}
        <div className="flex-1 bg-white rounded-2xl p-6 shadow-sm border border-gray-100">

          {/* CURRENT STATUS */}
          <p className="text-xs font-semibold tracking-widest text-gray-400 uppercase mb-3">
            Current Status
          </p>
          <div className="flex gap-3 mb-6">
            <button
              onClick={() => setStatus("available")}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 text-sm font-medium transition-all ${
                status === "available"
                  ? "border-neutral-900 text-neutral-900 bg-white shadow-sm"
                  : "border-gray-200 text-gray-500 bg-white"
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${status === "available" ? "bg-neutral-800" : "bg-gray-300"}`} />
              Available
            </button>

            <button
              onClick={() => setStatus("not_available")}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 text-sm font-medium transition-all ${
                status === "not_available"
                  ? "border-gray-500 text-gray-700 bg-white shadow-sm"
                  : "border-gray-200 text-gray-500 bg-white"
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${status === "not_available" ? "bg-gray-500" : "bg-gray-300"}`} />
              Not Available
            </button>
          </div>

          {/* INACTIVITY PERIOD */}
          <p className="text-xs font-semibold tracking-widest text-gray-400 uppercase mb-3">
            Inactivity Period
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full p-2.5 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-neutral-800"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full p-2.5 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-neutral-800"
              />
            </div>
          </div>

          {/* REASON FOR ABSENCE */}
          <p className="text-xs font-semibold tracking-widest text-gray-400 uppercase mb-3">
            Reason for Absence
          </p>
          <div className="relative mb-6">
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full appearance-none p-2.5 border border-gray-200 rounded-xl text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-neutral-800 pr-10"
            >
              <option>Exams</option>
              <option>Personal</option>
              <option>Health</option>
            </select>
            <svg
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>

          {/* CUSTOM REASON DETAILS */}
          <p className="text-xs font-semibold tracking-widest text-gray-400 uppercase mb-3">
            Custom Reason Details
          </p>
          <textarea
            placeholder="Provide more context (optional)..."
            value={customReason}
            onChange={(e) => setCustomReason(e.target.value)}
            rows={4}
            className="w-full p-3 border border-gray-200 rounded-xl text-sm text-gray-700 mb-6 resize-none focus:outline-none focus:ring-2 focus:ring-neutral-800 placeholder-gray-300"
          />

          {/* SAVE BUTTON */}
          <button
            onClick={handleSave}
            className="w-full bg-neutral-900 hover:bg-neutral-800 text-white py-3.5 rounded-xl text-sm font-semibold tracking-wide transition-colors flex items-center justify-center gap-2"
          >
            Update Status
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
            </svg>
          </button>
        </div>

        {/* RIGHT: SIDEBAR */}
        <div className="w-full lg:w-72 flex flex-col gap-4">

          {/* Last Active Period */}
          <div className="bg-neutral-900 text-white rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <svg className="w-4 h-4 opacity-70" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-sm font-semibold">Last Active Period</p>
            </div>
            {lastEntry ? (
              <>
                <p className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-0.5">
                  {lastEntry.start_date} &ndash; {lastEntry.end_date}
                </p>
                <p className="text-sm font-medium">{lastEntry.reason}</p>
              </>
            ) : (
              <p className="text-xs text-neutral-400">No entries yet</p>
            )}
          </div>

          {/* Platform Guidelines */}
          <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
            <p className="text-sm font-semibold text-gray-800 mb-3">Platform Guidelines</p>
            <ul className="space-y-3">
              {GUIDELINES.map((text, i) => (
                <li key={i} className="flex gap-2.5 text-xs text-gray-500 leading-relaxed">
                  <svg className="w-3.5 h-3.5 mt-0.5 shrink-0 text-neutral-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {text}
                </li>
              ))}
            </ul>
          </div>

          {/* Focus Banner */}
          <div className="relative bg-gray-700 rounded-2xl overflow-hidden h-28 flex items-end p-4">
            <div className="absolute inset-0 bg-gradient-to-t from-gray-900/80 to-transparent" />
            <p className="relative text-white text-sm font-semibold">Focus on what matters.</p>
          </div>

          {/* ENTRIES LIST */}
          {entries.length > 0 && (
            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
              <p className="text-sm font-semibold text-gray-800 mb-3">Your Availability</p>
              <div className="space-y-2">
                {entries.map((item) => (
                  <div
                    key={item.id}
                    className="flex justify-between items-center p-3 bg-gray-50 rounded-xl"
                  >
                    <div>
                      <p className="text-xs font-medium text-gray-700">
                        {item.start_date} &rarr; {item.end_date}
                      </p>
                      <p className="text-xs text-gray-400">
                        {item.reason} ({item.status})
                      </p>
                    </div>
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="text-red-400 hover:text-red-600 text-xs font-medium transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
