import {
  getStudentDepartment,
  getStudentName,
  getStudentProfileMeta,
  type StudentDataBlob,
} from "@/lib/student-data";

export type MeetingAudienceType = "all" | "departments" | "teams" | "selected_students";

export type MeetingRecord = {
  id: string;
  title: string;
  description?: string | null;
  date: string;
  time: string;
  location?: string | null;
  created_by?: string | null;
  created_at?: string | null;
  audience_type?: MeetingAudienceType | null;
  target_departments?: string[] | null;
  target_teams?: string[] | null;
  target_student_netids?: string[] | null;
  recipient_count?: number | null;
};

export type MeetingRecipientRecord = {
  id?: string;
  meeting_id: string;
  student_netid: string;
  student_name?: string | null;
  department?: string | null;
  team?: string | null;
  delivery_status?: string | null;
  invited_at?: string | null;
};

export type MeetingRsvpRecord = {
  id?: string;
  meeting_id: string;
  student_netid: string;
  status: "yes" | "no" | "maybe";
  responded_at?: string | null;
};

export type MeetingStudentRow = {
  id: string;
  netid: string;
  data: StudentDataBlob;
};

export function normalizeMeetingTime(time?: string | null) {
  if (!time) {
    return "00:00:00";
  }

  const trimmed = time.trim();
  if (/^\d{2}:\d{2}:\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  if (/^\d{2}:\d{2}$/.test(trimmed)) {
    return `${trimmed}:00`;
  }
  return trimmed;
}

export function toMeetingDateTimeValue(date: string, time?: string | null) {
  if (!date) {
    return Number.NaN;
  }

  return new Date(`${date}T${normalizeMeetingTime(time)}`).getTime();
}

export function toMeetingDayKey(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

export function getStudentTeam(data: StudentDataBlob | null | undefined) {
  return getStudentProfileMeta(data).primaryDomain || "Unassigned";
}

export function getMeetingAudienceType(meeting: MeetingRecord): MeetingAudienceType {
  return meeting.audience_type || "all";
}

export function getMeetingAudienceSummary(meeting: MeetingRecord) {
  const audienceType = getMeetingAudienceType(meeting);
  if (audienceType === "departments") {
    const items = meeting.target_departments?.filter(Boolean) ?? [];
    return items.length > 0 ? items.join(", ") : "Selected departments";
  }

  if (audienceType === "teams") {
    const items = meeting.target_teams?.filter(Boolean) ?? [];
    return items.length > 0 ? items.join(", ") : "Selected teams";
  }

  if (audienceType === "selected_students") {
    const count = meeting.target_student_netids?.length ?? 0;
    return count > 0 ? `${count} selected students` : "Selected students";
  }

  return "All students";
}

export function resolveMeetingRecipients(
  students: MeetingStudentRow[],
  audienceType: MeetingAudienceType,
  selections: {
    departments: string[];
    teams: string[];
    studentNetids: string[];
  },
) {
  const unique = new Map<string, MeetingRecipientRecord>();

  for (const student of students) {
    const department = getStudentDepartment(student.data);
    const team = getStudentTeam(student.data);
    const match =
      audienceType === "all" ||
      (audienceType === "departments" && selections.departments.includes(department)) ||
      (audienceType === "teams" && selections.teams.includes(team)) ||
      (audienceType === "selected_students" && selections.studentNetids.includes(student.netid));

    if (!match) {
      continue;
    }

    unique.set(student.netid, {
      meeting_id: "",
      student_netid: student.netid,
      student_name: getStudentName(student.data),
      department,
      team,
      delivery_status: "pending",
    });
  }

  return Array.from(unique.values());
}

export function filterMeetingsForStudent(
  meetings: MeetingRecord[],
  recipients: MeetingRecipientRecord[],
  studentNetid: string,
) {
  const invitedMeetingIds = new Set(
    recipients.filter((recipient) => recipient.student_netid === studentNetid).map((r) => r.meeting_id),
  );

  return meetings.filter((meeting) => {
    const audienceType = getMeetingAudienceType(meeting);

    if (audienceType === "all" || !meeting.audience_type) {
      return true;
    }

    return invitedMeetingIds.has(meeting.id);
  });
}

export function summarizeMeetingRsvps(
  recipients: MeetingRecipientRecord[],
  rsvps: MeetingRsvpRecord[],
  meetingId: string,
) {
  const invited = recipients.filter((recipient) => recipient.meeting_id === meetingId);
  const meetingRsvps = rsvps.filter((rsvp) => rsvp.meeting_id === meetingId);

  const counts = {
    invited: invited.length,
    yes: 0,
    no: 0,
    maybe: 0,
    pending: Math.max(invited.length - meetingRsvps.length, 0),
  };

  for (const rsvp of meetingRsvps) {
    counts[rsvp.status] += 1;
  }

  return counts;
}

export function buildGoogleCalendarUrl(meeting: {
  title: string;
  description?: string | null;
  location?: string | null;
  date: string;
  time?: string | null;
}) {
  const start = new Date(`${meeting.date}T${normalizeMeetingTime(meeting.time || "09:00")}`);
  const end = new Date(start.getTime() + 60 * 60 * 1000);

  const formatGoogle = (value: Date) =>
    value.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: meeting.title,
    details: meeting.description || "",
    location: meeting.location || "",
    dates: `${formatGoogle(start)}/${formatGoogle(end)}`,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
