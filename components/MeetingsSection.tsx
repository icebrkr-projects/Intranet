"use client";

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

type Meeting = {
  id: string;
  title: string;
  description?: string;
  date: string;
  time: string;
  location?: string;
};

type RSVP = {
  status: 'yes' | 'no' | 'maybe';
};

export default function MeetingsSection({ netid }: { netid?: string | null }) {
  if (!netid) return null;
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [rsvps, setRsvps] = useState<Record<string, RSVP>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMeetings();
  }, []);

  async function fetchMeetings() {
    if (!supabase) return;

    const { data: meetingsData } = await supabase
      .from('meetings')
      .select('*')
      .gte('date', new Date().toISOString().split('T')[0])
      .order('date', { ascending: true })
      .order('time', { ascending: true });

    const { data: rsvpsData } = await supabase
      .from('rsvps')
      .select('meeting_id, status')
      .eq('student_netid', netid);

    const rsvpMap: Record<string, RSVP> = {};
    rsvpsData?.forEach(rsvp => {
      rsvpMap[rsvp.meeting_id] = { status: rsvp.status };
    });

    setMeetings(meetingsData || []);
    setRsvps(rsvpMap);
    setLoading(false);
  }

  async function updateRSVP(meetingId: string, status: 'yes' | 'no' | 'maybe') {
    if (!supabase) return;

    const { error } = await supabase
      .from('rsvps')
      .upsert({
        meeting_id: meetingId,
        student_netid: netid,
        status,
      });

    if (!error) {
      setRsvps(prev => ({ ...prev, [meetingId]: { status } }));
    }
  }

  if (loading) return <div>Loading meetings...</div>;

  if (meetings.length === 0) return null;

  return (
    <div
      className="sp-card"
      style={{ background:"#fff", borderRadius:20, border:"1px solid #e5e5e5", boxShadow:"0 8px 28px rgba(0,0,0,0.07)", padding:20, animationDelay:"0.12s" }}
    >
      <h3 style={{ margin:0, fontSize:18, fontWeight:800, color:"#000000", marginBottom:16 }}>Upcoming Meetings</h3>
      <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
        {meetings.map(meeting => (
          <div key={meeting.id} style={{ padding:16, border:"1px solid #e5e5e5", borderRadius:12 }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"start", marginBottom:8 }}>
              <div>
                <h4 style={{ margin:0, fontSize:16, fontWeight:700, color:"#000000" }}>{meeting.title}</h4>
                <p style={{ margin:"4px 0", fontSize:14, color:"#666" }}>
                  {new Date(meeting.date).toLocaleDateString()} at {meeting.time}
                  {meeting.location && ` • ${meeting.location}`}
                </p>
                {meeting.description && <p style={{ margin:0, fontSize:14, color:"#666" }}>{meeting.description}</p>}
              </div>
              <div style={{ display:"flex", gap:8 }}>
                {(['yes', 'no', 'maybe'] as const).map(status => (
                  <button
                    key={status}
                    onClick={() => updateRSVP(meeting.id, status)}
                    style={{
                      padding:"6px 12px",
                      borderRadius:8,
                      border:"1px solid #ddd",
                      background: rsvps[meeting.id]?.status === status ? "#007bff" : "#fff",
                      color: rsvps[meeting.id]?.status === status ? "#fff" : "#000",
                      fontSize:12,
                      fontWeight:600,
                      cursor:"pointer"
                    }}
                  >
                    {status.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            {rsvps[meeting.id] && (
              <p style={{ margin:0, fontSize:12, color:"#666" }}>
                Your RSVP: {rsvps[meeting.id].status}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}