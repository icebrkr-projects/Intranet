"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { CalendarDays, Clock3, MapPin, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { getStoredStudentData } from "@/lib/student-data";
import {
  filterMeetingsForStudent,
  getMeetingAudienceSummary,
  normalizeMeetingTime,
  summarizeMeetingRsvps,
  toMeetingDateTimeValue,
  toMeetingDayKey,
  type MeetingRecipientRecord,
  type MeetingRecord,
  type MeetingRsvpRecord,
} from "@/lib/meetings";

function subscribeNetid(callback: () => void) {
  if (typeof window === "undefined") {
    return () => {};
  }

  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener("student-data-updated", handler as EventListener);

  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener("student-data-updated", handler as EventListener);
  };
}

function getNetidSnapshot() {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage.getItem("netid") || getStoredStudentData()?.netid || null;
}

export default function StudentMeetingsPage() {
  const { user } = useAuth();
  const [meetings, setMeetings] = useState<MeetingRecord[]>([]);
  const [recipients, setRecipients] = useState<MeetingRecipientRecord[]>([]);
  const [rsvps, setRsvps] = useState<Record<string, MeetingRsvpRecord["status"]>>({});
  const [loading, setLoading] = useState(true);
  const clientNetid = useSyncExternalStore(subscribeNetid, getNetidSnapshot, () => null);
  const netid = user?.netid ?? clientNetid;

  async function fetchMeetings(activeNetid: string) {
    if (!supabase || !activeNetid) {
      return;
    }

    const todayKey = toMeetingDayKey(new Date());

    const [{ data: meetingsData }, recipientsResponse, { data: rsvpsData }] = await Promise.all([
      supabase
        .from("meetings")
        .select("*")
        .gte("date", todayKey)
        .order("date", { ascending: true })
        .order("time", { ascending: true }),
      supabase.from("meeting_recipients").select("*"),
      supabase.from("rsvps").select("*").eq("student_netid", activeNetid),
    ]);

    const allMeetings = ((meetingsData ?? []) as MeetingRecord[]) ?? [];
    const recipientRows = (((recipientsResponse.data ?? []) as MeetingRecipientRecord[]) ?? []);
    const visibleMeetings = recipientsResponse.error
      ? allMeetings
      : filterMeetingsForStudent(allMeetings, recipientRows, activeNetid);

    const rsvpMap: Record<string, MeetingRsvpRecord["status"]> = {};
    (((rsvpsData ?? []) as MeetingRsvpRecord[]) ?? []).forEach((row) => {
      rsvpMap[row.meeting_id] = row.status;
    });

    setMeetings(visibleMeetings);
    setRecipients(recipientRows);
    setRsvps(rsvpMap);
    setLoading(false);
  }

  useEffect(() => {
    if (!netid) {
      return;
    }

    void (async () => {
      await fetchMeetings(netid);
    })();
  }, [netid]);

  async function updateRSVP(meetingId: string, status: "yes" | "no" | "maybe") {
    if (!supabase || !netid) {
      return;
    }

    const { error } = await supabase.from("rsvps").upsert({
      meeting_id: meetingId,
      student_netid: netid,
      status,
    });

    if (!error) {
      setRsvps((current) => ({ ...current, [meetingId]: status }));
    }
  }

  const meetingRecipients = useMemo(() => {
    const map = new Map<string, MeetingRecipientRecord[]>();
    for (const recipient of recipients) {
      const existing = map.get(recipient.meeting_id) ?? [];
      existing.push(recipient);
      map.set(recipient.meeting_id, existing);
    }
    return map;
  }, [recipients]);

  if (loading) {
    return <div className="p-6 text-sm text-[#6d8794]">Loading meetings...</div>;
  }

  if (!netid) {
    return <div className="p-6 text-sm text-[#6d8794]">Please log in to view your meetings.</div>;
  }

  return (
    <section className="space-y-6 p-2 sm:p-3">
      <div className="rounded-[28px] border border-[#e8eef2] bg-white px-6 py-6 shadow-[0_18px_50px_rgba(15,23,42,0.06)] sm:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8aa0ad]">
              Student Meetings
            </p>
            <h1 className="mt-3 text-[2.2rem] font-semibold tracking-[-0.06em] text-[#223846]">
              My Meetings
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#6d8794]">
              Only the meetings you are invited to appear here. RSVP once and the admin can track it.
            </p>
          </div>

          <div className="rounded-full border border-[#e5edf2] bg-[#f7fafc] px-4 py-2 text-sm font-medium text-[#4f6774]">
            {meetings.length} upcoming
          </div>
        </div>
      </div>

      {meetings.length === 0 ? (
        <div className="rounded-[28px] border border-dashed border-[#dbe5ea] bg-white px-6 py-10 text-center text-sm text-[#7a919d] shadow-[0_18px_50px_rgba(15,23,42,0.04)]">
          No meetings scheduled for you right now.
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {meetings.map((meeting) => {
            const visibleRecipients = meetingRecipients.get(meeting.id) ?? [];
            const stats = summarizeMeetingRsvps(visibleRecipients, [], meeting.id);
            const activeRsvp = rsvps[meeting.id];
            return (
              <div
                key={meeting.id}
                className="rounded-[28px] border border-[#e8eef2] bg-white p-5 shadow-[0_18px_50px_rgba(15,23,42,0.05)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-semibold tracking-[-0.03em] text-[#243845]">
                      {meeting.title}
                    </p>
                    <p className="mt-2 text-sm text-[#5e7682]">
                      {new Date(toMeetingDateTimeValue(meeting.date, meeting.time)).toLocaleString([], {
                        weekday: "long",
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#f3f7f9] px-3 py-1 text-xs font-semibold text-[#6d8794]">
                    {getMeetingAudienceSummary(meeting)}
                  </span>
                </div>

                {meeting.description ? (
                  <p className="mt-3 text-sm leading-6 text-[#607783]">{meeting.description}</p>
                ) : null}

                <div className="mt-4 flex flex-wrap gap-3 text-sm text-[#5e7682]">
                  <div className="flex items-center gap-2 rounded-full bg-[#f7fafc] px-3 py-2">
                    <CalendarDays className="h-4 w-4" />
                    <span>{meeting.date}</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-full bg-[#f7fafc] px-3 py-2">
                    <Clock3 className="h-4 w-4" />
                    <span>{normalizeMeetingTime(meeting.time).slice(0, 5)}</span>
                  </div>
                  {meeting.location ? (
                    <div className="flex items-center gap-2 rounded-full bg-[#f7fafc] px-3 py-2">
                      <MapPin className="h-4 w-4" />
                      <span>{meeting.location}</span>
                    </div>
                  ) : null}
                  <div className="flex items-center gap-2 rounded-full bg-[#f7fafc] px-3 py-2">
                    <Users className="h-4 w-4" />
                    <span>{stats.invited || meeting.recipient_count || 0} invited</span>
                  </div>
                </div>

                <div className="mt-5">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8ca0ab]">
                    RSVP
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(["yes", "maybe", "no"] as const).map((status) => {
                      const active = activeRsvp === status;
                      const activeClasses =
                        status === "yes"
                          ? "bg-emerald-500 text-white"
                          : status === "no"
                            ? "bg-rose-500 text-white"
                            : "bg-amber-500 text-white";

                      return (
                        <button
                          key={status}
                          onClick={() => updateRSVP(meeting.id, status)}
                          className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                            active ? activeClasses : "bg-[#f3f7f9] text-[#4f6774] hover:bg-[#e8f0f4]"
                          }`}
                        >
                          {status === "yes" ? "Going" : status === "no" ? "Not Going" : "Maybe"}
                        </button>
                      );
                    })}
                  </div>

                  <p className="mt-3 text-sm text-[#6d8794]">
                    {activeRsvp ? `Your current RSVP: ${activeRsvp}` : "You have not responded yet."}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
