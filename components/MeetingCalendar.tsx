"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, MapPin, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  getMeetingAudienceSummary,
  resolveMeetingRecipients,
  summarizeMeetingRsvps,
  toMeetingDateTimeValue,
  toMeetingDayKey,
  type MeetingAudienceType,
  type MeetingRecipientRecord,
  type MeetingRecord,
  type MeetingRsvpRecord,
  type MeetingStudentRow,
} from "@/lib/meetings";
import {
  getStudentDepartment,
  getStudentName,
  getStudentProfileMeta,
  getStudentRegistrationNumber,
} from "@/lib/student-data";

const audienceOptions: Array<{ value: MeetingAudienceType; label: string; helper: string }> = [
  {
    value: "all",
    label: "All Students",
    helper: "Broadcast this meeting to the entire student network.",
  },
  {
    value: "departments",
    label: "Departments",
    helper: "Invite students by academic department.",
  },
  {
    value: "teams",
    label: "Teams",
    helper: "Invite Icebrkr teams/domains only.",
  },
  {
    value: "selected_students",
    label: "Selected Students",
    helper: "Hand-pick who should receive this meeting.",
  },
];

type DraftMeeting = {
  title: string;
  description: string;
  date: string;
  time: string;
  location: string;
  audienceType: MeetingAudienceType;
  departments: string[];
  teams: string[];
  studentNetids: string[];
};

const emptyDraft: DraftMeeting = {
  title: "",
  description: "",
  date: "",
  time: "",
  location: "",
  audienceType: "all",
  departments: [],
  teams: [],
  studentNetids: [],
};

export default function MeetingCalendar() {
  const [students, setStudents] = useState<MeetingStudentRow[]>([]);
  const [meetings, setMeetings] = useState<MeetingRecord[]>([]);
  const [recipients, setRecipients] = useState<MeetingRecipientRecord[]>([]);
  const [rsvps, setRsvps] = useState<MeetingRsvpRecord[]>([]);
  const [draft, setDraft] = useState<DraftMeeting>(emptyDraft);
  const [studentSearch, setStudentSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [supportsAudienceSchema, setSupportsAudienceSchema] = useState(true);
  const [supportsRecipientsTable, setSupportsRecipientsTable] = useState(true);

  async function fetchData() {
    if (!supabase) {
      setLoading(false);
      return;
    }

    const [
      { data: studentsData },
      { data: meetingsData },
      recipientsResponse,
      { data: rsvpData },
      schemaProbe,
    ] =
      await Promise.all([
        supabase.from("students").select("id, netid, data"),
        supabase.from("meetings").select("*").order("date", { ascending: true }).order("time", { ascending: true }),
        supabase.from("meeting_recipients").select("*"),
        supabase.from("rsvps").select("*"),
        supabase.from("meetings").select("id, audience_type, recipient_count").limit(1),
      ]);

    const recipientsData = recipientsResponse.data;
    const recipientsError = recipientsResponse.error;
    if (recipientsError) {
      setSupportsRecipientsTable(false);
    }
    if (schemaProbe.error) {
      setSupportsAudienceSchema(false);
    }

    setStudents(((studentsData ?? []) as MeetingStudentRow[]) ?? []);
    setMeetings(((meetingsData ?? []) as MeetingRecord[]) ?? []);
    setRecipients(((recipientsData ?? []) as MeetingRecipientRecord[]) ?? []);
    setRsvps(((rsvpData ?? []) as MeetingRsvpRecord[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void (async () => {
      await fetchData();
    })();
  }, []);

  const departmentOptions = useMemo(
    () =>
      Array.from(new Set(students.map((student) => getStudentDepartment(student.data)).filter(Boolean))).sort(),
    [students],
  );

  const teamOptions = useMemo(
    () =>
      Array.from(
        new Set(students.map((student) => getStudentProfileMeta(student.data).primaryDomain).filter(Boolean)),
      ).sort(),
    [students],
  );

  const filteredStudents = useMemo(() => {
    const query = studentSearch.trim().toLowerCase();
    const rows = students.map((student) => ({
      netid: student.netid,
      name: getStudentName(student.data),
      registrationNumber: getStudentRegistrationNumber(student.data),
      department: getStudentDepartment(student.data),
      team: getStudentProfileMeta(student.data).primaryDomain || "Unassigned",
    }));

    if (!query) {
      return rows.slice(0, 24);
    }

    return rows
      .filter(
        (row) =>
          row.name.toLowerCase().includes(query) ||
          row.netid.toLowerCase().includes(query) ||
          row.registrationNumber.toLowerCase().includes(query) ||
          row.department.toLowerCase().includes(query) ||
          row.team.toLowerCase().includes(query),
      )
      .slice(0, 24);
  }, [studentSearch, students]);

  const resolvedRecipients = useMemo(
    () =>
      resolveMeetingRecipients(students, draft.audienceType, {
        departments: draft.departments,
        teams: draft.teams,
        studentNetids: draft.studentNetids,
      }),
    [draft.audienceType, draft.departments, draft.studentNetids, draft.teams, students],
  );

  const todayKey = toMeetingDayKey(new Date());
  const upcomingMeetings = useMemo(
    () =>
      meetings
        .filter((meeting) => meeting.date >= todayKey)
        .sort(
          (left, right) =>
            toMeetingDateTimeValue(left.date, left.time) - toMeetingDateTimeValue(right.date, right.time),
        ),
    [meetings, todayKey],
  );

  async function addMeeting(event: React.FormEvent) {
    event.preventDefault();
    if (!supabase) {
      return;
    }

    if ((draft.audienceType !== "all") && (!supportsAudienceSchema || !supportsRecipientsTable)) {
      setError(
        "Targeted meetings need the new meetings SQL migration in Supabase first. Run it, then try again.",
      );
      return;
    }

    if (resolvedRecipients.length === 0) {
      setError("No students match the selected audience.");
      return;
    }

    setSaving(true);
    setError(null);

    const audiencePayload = {
      title: draft.title.trim(),
      description: draft.description.trim() || null,
      date: draft.date,
      time: draft.time,
      location: draft.location.trim() || null,
      audience_type: draft.audienceType,
      target_departments: draft.departments,
      target_teams: draft.teams,
      target_student_netids: draft.studentNetids,
      recipient_count: resolvedRecipients.length,
      created_by: "admin",
    };

    let meeting: MeetingRecord | null = null;
    let meetingError: { message?: string | null } | null = null;

    const primaryInsert = await supabase
      .from("meetings")
      .insert([audiencePayload])
      .select("*")
      .single();

    meeting = (primaryInsert.data as MeetingRecord | null) ?? null;
    meetingError = primaryInsert.error;

    if (
      meetingError &&
      /audience_type|target_departments|target_teams|target_student_netids|recipient_count/i.test(
        meetingError.message || "",
      )
    ) {
      setSupportsAudienceSchema(false);
      const legacyInsert = await supabase
        .from("meetings")
        .insert([
          {
            title: draft.title.trim(),
            description: draft.description.trim() || null,
            date: draft.date,
            time: draft.time,
            location: draft.location.trim() || null,
            created_by: "admin",
          },
        ])
        .select("*")
        .single();

      meeting = (legacyInsert.data as MeetingRecord | null) ?? null;
      meetingError = legacyInsert.error;
    }

    if (meetingError || !meeting) {
      setSaving(false);
      setError(meetingError?.message || "Unable to schedule the meeting.");
      return;
    }

    if (supportsRecipientsTable) {
      const recipientPayload = resolvedRecipients.map((recipient) => ({
        ...recipient,
        meeting_id: meeting.id,
      }));

      const { error: recipientError } = await supabase.from("meeting_recipients").insert(recipientPayload);

      if (recipientError) {
        if (/meeting_recipients/i.test(recipientError.message || "")) {
          setSupportsRecipientsTable(false);
        } else {
          setSaving(false);
          setError(recipientError.message || "Meeting saved, but recipients could not be assigned.");
          await fetchData();
          return;
        }
      }
    }

    const notifyResponse = await fetch("/api/meetings/notify", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        meeting,
        recipients: resolvedRecipients,
      }),
    });

    if (!notifyResponse.ok) {
      const payload = (await notifyResponse.json().catch(() => null)) as { error?: string } | null;
      setError(payload?.error || "Meeting saved, but email delivery failed.");
    }

    setDraft(emptyDraft);
    setStudentSearch("");
    setSaving(false);
    await fetchData();
  }

  async function deleteMeeting(meetingId: string) {
    if (!supabase) {
      return;
    }

    setDeletingId(meetingId);
    setError(null);

    const { error: deleteError } = await supabase.from("meetings").delete().eq("id", meetingId);

    if (deleteError) {
      setError(deleteError.message || "Unable to delete the meeting.");
      setDeletingId(null);
      return;
    }

    setDeletingId(null);
    await fetchData();
  }

  function toggleChoice(list: string[], value: string) {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  function toggleStudent(netid: string) {
    setDraft((current) => ({
      ...current,
      studentNetids: toggleChoice(current.studentNetids, netid),
    }));
  }

  const recentMeetings = upcomingMeetings.slice(0, 6);

  if (loading) {
    return <div className="text-sm text-[#6d8794]">Loading meetings...</div>;
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
      <div className="space-y-5">
        <div className="rounded-[28px] border border-[#e8eef2] bg-white p-5 shadow-[0_18px_50px_rgba(15,23,42,0.05)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8ca0ab]">
                Meeting Composer
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-[#243845]">
                Schedule a targeted meeting
              </h2>
              <p className="mt-1 text-sm text-[#6d8794]">
                Invite the right students by department, team, or individual selection.
              </p>
            </div>
            <div className="rounded-full border border-[#e5edf2] bg-[#f7fafc] px-4 py-2 text-sm font-medium text-[#4f6774]">
              {resolvedRecipients.length} invited
            </div>
          </div>

          <form className="mt-6 space-y-5" onSubmit={addMeeting}>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8ca0ab]">
                  Meeting Title
                </span>
                <input
                  value={draft.title}
                  onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
                  required
                  className="w-full rounded-2xl border border-[#dbe6eb] bg-[#fbfdfe] px-4 py-3 text-sm text-[#243845] outline-none transition focus:border-[#8cb7c5] focus:bg-white"
                  placeholder="Weekly team sync"
                />
              </label>

              <label className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8ca0ab]">
                  Location
                </span>
                <input
                  value={draft.location}
                  onChange={(event) => setDraft((current) => ({ ...current, location: event.target.value }))}
                  className="w-full rounded-2xl border border-[#dbe6eb] bg-[#fbfdfe] px-4 py-3 text-sm text-[#243845] outline-none transition focus:border-[#8cb7c5] focus:bg-white"
                  placeholder="Conference room / Google Meet"
                />
              </label>
            </div>

            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8ca0ab]">
                Description
              </span>
              <textarea
                value={draft.description}
                onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}
                rows={3}
                className="w-full rounded-2xl border border-[#dbe6eb] bg-[#fbfdfe] px-4 py-3 text-sm text-[#243845] outline-none transition focus:border-[#8cb7c5] focus:bg-white"
                placeholder="Agenda, prep work, or anything students need to know."
              />
            </label>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8ca0ab]">
                  Date
                </span>
                <input
                  type="date"
                  value={draft.date}
                  onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value }))}
                  required
                  className="w-full rounded-2xl border border-[#dbe6eb] bg-[#fbfdfe] px-4 py-3 text-sm text-[#243845] outline-none transition focus:border-[#8cb7c5] focus:bg-white"
                />
              </label>

              <label className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8ca0ab]">
                  Time
                </span>
                <input
                  type="time"
                  value={draft.time}
                  onChange={(event) => setDraft((current) => ({ ...current, time: event.target.value }))}
                  required
                  className="w-full rounded-2xl border border-[#dbe6eb] bg-[#fbfdfe] px-4 py-3 text-sm text-[#243845] outline-none transition focus:border-[#8cb7c5] focus:bg-white"
                />
              </label>
            </div>

            <div className="space-y-3">
              <div>
                <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8ca0ab]">
                  Audience
                </span>
                <p className="mt-1 text-sm text-[#6d8794]">
                  Choose exactly who should receive this meeting and RSVP request.
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {audienceOptions.map((option) => {
                  const active = draft.audienceType === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() =>
                        setDraft((current) => ({
                          ...current,
                          audienceType: option.value,
                          departments: option.value === "departments" ? current.departments : [],
                          teams: option.value === "teams" ? current.teams : [],
                          studentNetids:
                            option.value === "selected_students" ? current.studentNetids : [],
                        }))
                      }
                      className={`rounded-[22px] border px-4 py-4 text-left transition ${
                        active
                          ? "border-[#8cb7c5] bg-[#f4fafc] shadow-[0_10px_25px_rgba(15,23,42,0.05)]"
                          : "border-[#e3ebf0] bg-[#fbfdfe] hover:border-[#c6d6de]"
                      }`}
                    >
                      <p className="text-sm font-semibold text-[#243845]">{option.label}</p>
                      <p className="mt-1 text-sm text-[#6d8794]">{option.helper}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {draft.audienceType === "departments" ? (
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8ca0ab]">
                  Select Departments
                </p>
                <div className="flex flex-wrap gap-2">
                  {departmentOptions.map((department) => {
                    const active = draft.departments.includes(department);
                    return (
                      <button
                        key={department}
                        type="button"
                        onClick={() =>
                          setDraft((current) => ({
                            ...current,
                            departments: toggleChoice(current.departments, department),
                          }))
                        }
                        className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                          active
                            ? "bg-[#1f4757] text-white"
                            : "border border-[#d9e4ea] bg-white text-[#4f6774] hover:border-[#a9c0cb]"
                        }`}
                      >
                        {department}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {draft.audienceType === "teams" ? (
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8ca0ab]">
                  Select Teams
                </p>
                <div className="flex flex-wrap gap-2">
                  {teamOptions.map((team) => {
                    const active = draft.teams.includes(team);
                    return (
                      <button
                        key={team}
                        type="button"
                        onClick={() =>
                          setDraft((current) => ({
                            ...current,
                            teams: toggleChoice(current.teams, team),
                          }))
                        }
                        className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                          active
                            ? "bg-[#1f4757] text-white"
                            : "border border-[#d9e4ea] bg-white text-[#4f6774] hover:border-[#a9c0cb]"
                        }`}
                      >
                        {team}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {draft.audienceType === "selected_students" ? (
              <div className="space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8ca0ab]">
                    Select Students
                  </p>
                  <input
                    value={studentSearch}
                    onChange={(event) => setStudentSearch(event.target.value)}
                    className="w-full rounded-2xl border border-[#dbe6eb] bg-[#fbfdfe] px-4 py-3 text-sm text-[#243845] outline-none transition focus:border-[#8cb7c5] focus:bg-white sm:max-w-sm"
                    placeholder="Search by name, reg no, team..."
                  />
                </div>

                <div className="max-h-[340px] space-y-2 overflow-y-auto rounded-[24px] border border-[#e7eef2] bg-[#fbfdfe] p-3">
                  {filteredStudents.map((student) => {
                    const active = draft.studentNetids.includes(student.netid);
                    return (
                      <button
                        key={student.netid}
                        type="button"
                        onClick={() => toggleStudent(student.netid)}
                        className={`flex w-full items-start justify-between rounded-[18px] border px-4 py-3 text-left transition ${
                          active
                            ? "border-[#8cb7c5] bg-white shadow-[0_10px_25px_rgba(15,23,42,0.04)]"
                            : "border-transparent bg-white hover:border-[#d7e2e8]"
                        }`}
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#243845]">{student.name}</p>
                          <p className="mt-1 text-xs text-[#6d8794]">
                            {student.registrationNumber || student.netid}
                          </p>
                          <p className="mt-1 text-xs text-[#8ca0ab]">
                            {student.department} · {student.team}
                          </p>
                        </div>
                        {active ? (
                          <CheckCircle2 className="mt-0.5 h-5 w-5 text-[#2b718a]" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="rounded-[22px] border border-[#e5edf2] bg-[#f8fbfd] px-4 py-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8ca0ab]">
                    Delivery Preview
                  </p>
                  <p className="mt-1 text-sm text-[#4f6774]">
                    {draft.audienceType === "all"
                      ? "This meeting will be visible to every student."
                      : `This meeting will reach ${resolvedRecipients.length} student${resolvedRecipients.length === 1 ? "" : "s"}.`}
                  </p>
                </div>
                <div className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#243845]">
                  {resolvedRecipients.length} recipients
                </div>
              </div>
            </div>

            {!supportsAudienceSchema || !supportsRecipientsTable ? (
              <div className="rounded-[18px] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                Advanced targeting needs the latest meetings SQL migration. Until then, meetings will
                save in legacy mode and remain globally visible to students.
              </div>
            ) : null}

            {error ? (
              <div className="rounded-[18px] border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            ) : null}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-[#1f4757] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#183948] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {saving ? "Scheduling..." : "Schedule Meeting"}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="space-y-5">
        <div className="rounded-[28px] border border-[#e8eef2] bg-white p-5 shadow-[0_18px_50px_rgba(15,23,42,0.05)]">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8ca0ab]">
                Upcoming Schedule
              </p>
              <h3 className="mt-2 text-xl font-semibold tracking-[-0.04em] text-[#243845]">
                Meetings in queue
              </h3>
            </div>
            <div className="rounded-full border border-[#e5edf2] bg-[#f7fafc] px-4 py-2 text-sm font-medium text-[#4f6774]">
              {recentMeetings.length} upcoming
            </div>
          </div>

          <div className="space-y-3">
            {recentMeetings.length === 0 ? (
              <div className="rounded-[20px] border border-dashed border-[#dbe5ea] bg-[#fbfdfe] px-4 py-5 text-sm text-[#7a919d]">
                No meetings scheduled yet.
              </div>
            ) : (
              recentMeetings.map((meeting) => {
                const stats = summarizeMeetingRsvps(recipients, rsvps, meeting.id);
                return (
                  <div
                    key={meeting.id}
                    className="rounded-[22px] border border-[#ebf1f4] bg-[#fbfdfe] px-4 py-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[#243845]">{meeting.title}</p>
                        <p className="mt-1 text-sm text-[#5e7682]">
                          {new Date(toMeetingDateTimeValue(meeting.date, meeting.time)).toLocaleString([], {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </p>
                        <p className="mt-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#8ca0ab]">
                          {getMeetingAudienceSummary(meeting)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#4f6774]">
                          {stats.invited} invited
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteMeeting(meeting.id)}
                          disabled={deletingId === meeting.id}
                          className="rounded-full border border-rose-100 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {deletingId === meeting.id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </div>

                    {meeting.location ? (
                      <div className="mt-3 flex items-center gap-2 text-sm text-[#6d8794]">
                        <MapPin className="h-4 w-4" />
                        <span>{meeting.location}</span>
                      </div>
                    ) : null}

                    <div className="mt-3 grid grid-cols-4 gap-2">
                      <div className="rounded-2xl bg-white px-3 py-2">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8ca0ab]">
                          Yes
                        </p>
                        <p className="mt-1 text-lg font-semibold text-[#243845]">{stats.yes}</p>
                      </div>
                      <div className="rounded-2xl bg-white px-3 py-2">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8ca0ab]">
                          Maybe
                        </p>
                        <p className="mt-1 text-lg font-semibold text-[#243845]">{stats.maybe}</p>
                      </div>
                      <div className="rounded-2xl bg-white px-3 py-2">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8ca0ab]">
                          No
                        </p>
                        <p className="mt-1 text-lg font-semibold text-[#243845]">{stats.no}</p>
                      </div>
                      <div className="rounded-2xl bg-white px-3 py-2">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8ca0ab]">
                          Pending
                        </p>
                        <p className="mt-1 text-lg font-semibold text-[#243845]">{stats.pending}</p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="rounded-[28px] border border-[#e8eef2] bg-white p-5 shadow-[0_18px_50px_rgba(15,23,42,0.05)]">
          <div className="mb-4 flex items-start gap-3">
            <div className="rounded-2xl bg-[#eef4f7] p-3 text-[#31586b]">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-semibold tracking-[-0.03em] text-[#243845]">
                Audience rule
              </h3>
              <p className="mt-1 text-sm text-[#7a919d]">
                Students only see meetings they are invited to. RSVP is tracked per invited student.
              </p>
            </div>
          </div>

          <div className="grid gap-3">
            {audienceOptions.map((option) => (
              <div key={option.value} className="rounded-[20px] border border-[#edf2f5] bg-[#fbfdfe] px-4 py-4">
                <p className="text-sm font-semibold text-[#243845]">{option.label}</p>
                <p className="mt-1 text-sm text-[#5e7682]">{option.helper}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
