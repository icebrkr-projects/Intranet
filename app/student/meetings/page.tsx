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

export default function StudentMeetingsPage() {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [rsvps, setRsvps] = useState<Record<string, RSVP>>({});
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const netid = typeof window !== 'undefined' ? localStorage.getItem('netid') : null;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted && netid) {
      fetchMeetings();
    } else if (mounted) {
      setLoading(false);
    }
  }, [mounted, netid]);

  async function fetchMeetings() {
    if (!supabase || !netid) return;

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
    if (!supabase || !netid) return;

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

  if (!mounted) return null;

  if (!netid) return <div>Please log in</div>;

  if (loading) return <div>Loading meetings...</div>;

  return (
    <div className="p-6 lg:p-10 min-h-screen" style={{ background: "#fafafa" }}>
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-6" style={{ color: "#262626" }}>My Meetings</h1>
        <p className="text-slate-500 mb-8">View upcoming meetings and manage your RSVPs</p>

        {meetings.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-slate-400">No upcoming meetings scheduled</p>
          </div>
        ) : (
          <div className="space-y-6">
            {meetings.map(meeting => (
              <div key={meeting.id} className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-xl font-bold" style={{ color: "#262626" }}>{meeting.title}</h3>
                    <p className="text-slate-600 mt-1">
                      {new Date(meeting.date).toLocaleDateString('en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      })} at {meeting.time}
                      {meeting.location && ` • ${meeting.location}`}
                    </p>
                    {meeting.description && (
                      <p className="text-slate-500 mt-2">{meeting.description}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {(['yes', 'no', 'maybe'] as const).map(status => (
                      <button
                        key={status}
                        onClick={() => updateRSVP(meeting.id, status)}
                        className={`px-4 py-2 rounded-lg font-semibold text-sm transition-colors ${
                          rsvps[meeting.id]?.status === status
                            ? status === 'yes' ? 'bg-green-500 text-white'
                            : status === 'no' ? 'bg-red-500 text-white'
                            : 'bg-yellow-500 text-white'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        {status.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
                {rsvps[meeting.id] && (
                  <div className="text-sm text-slate-500">
                    Your RSVP: <span className="font-semibold capitalize">{rsvps[meeting.id].status}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}