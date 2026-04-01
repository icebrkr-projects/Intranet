import { NextResponse } from "next/server";
import nodemailer from "nodemailer";

import { buildGoogleCalendarUrl, normalizeMeetingTime } from "@/lib/meetings";

type Payload = {
  meeting: {
    id: string;
    title: string;
    description?: string | null;
    date: string;
    time: string;
    location?: string | null;
  };
  recipients: Array<{
    student_netid: string;
    student_name?: string | null;
  }>;
};

function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name}`);
  }
  return value;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Payload;
    const host = requireEnv("SMTP_HOST");
    const port = Number(process.env.SMTP_PORT || "587");
    const user = requireEnv("SMTP_USER");
    const pass = requireEnv("SMTP_PASS");
    const from = process.env.SMTP_FROM || user;

    if (!body?.meeting?.title || !body?.meeting?.date || !body?.meeting?.time) {
      return NextResponse.json({ error: "Invalid meeting payload." }, { status: 400 });
    }

    const recipients = body.recipients
      .map((recipient) => recipient.student_netid)
      .filter(Boolean);

    if (recipients.length === 0) {
      return NextResponse.json({ error: "No recipients provided." }, { status: 400 });
    }

    const calendarUrl = buildGoogleCalendarUrl(body.meeting);
    const meetingDate = new Date(`${body.meeting.date}T${normalizeMeetingTime(body.meeting.time)}`);
    const formattedTime = meetingDate.toLocaleString([], {
      weekday: "long",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user,
        pass,
      },
    });

    await transporter.sendMail({
      from,
      to: from,
      bcc: recipients,
      subject: `Icebrkr Meeting Invite: ${body.meeting.title}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;padding:24px;color:#223846">
          <div style="border:1px solid #e8eef2;border-radius:20px;padding:28px;background:#ffffff">
            <p style="margin:0 0 12px;font-size:12px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#8aa0ad">Icebrkr Meeting Invite</p>
            <h1 style="margin:0 0 12px;font-size:28px;line-height:1.1">${body.meeting.title}</h1>
            <p style="margin:0 0 18px;font-size:15px;color:#5e7682">
              ${formattedTime}${body.meeting.location ? ` · ${body.meeting.location}` : ""}
            </p>
            ${
              body.meeting.description
                ? `<p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:#4f6774">${body.meeting.description}</p>`
                : ""
            }
            <div style="display:flex;gap:12px;flex-wrap:wrap">
              <a href="${calendarUrl}" style="display:inline-block;background:#1f4757;color:#fff;text-decoration:none;padding:12px 18px;border-radius:999px;font-weight:700">
                Add to Google Calendar
              </a>
            </div>
            <p style="margin:24px 0 0;font-size:13px;color:#8aa0ad">
              Please check the intranet meetings page to RSVP.
            </p>
          </div>
        </div>
      `,
    });

    return NextResponse.json({ ok: true, sent: recipients.length });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to send meeting emails." },
      { status: 500 },
    );
  }
}
