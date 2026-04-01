"use client";

import MeetingCalendar from "@/components/MeetingCalendar";

export default function AdminMeetingsPage() {
  return (
    <section className="space-y-6 p-2 sm:p-3">
      <div className="rounded-[28px] border border-[#e8eef2] bg-white px-6 py-6 shadow-[0_18px_50px_rgba(15,23,42,0.06)] sm:px-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8aa0ad]">
          Admin Meetings
        </p>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-[-0.04em] text-[#213847]">
              Meeting Calendar
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#6d8794]">
              Schedule, review, and manage upcoming meetings from one place.
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-[28px] border border-[#e8eef2] bg-white p-6 shadow-[0_18px_50px_rgba(15,23,42,0.06)] sm:p-8">
        <MeetingCalendar />
      </div>
    </section>
  );
}
