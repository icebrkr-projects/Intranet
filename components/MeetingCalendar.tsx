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
  meeting_id: string;
  student_netid: string;
  status: 'yes' | 'no' | 'maybe';
};

export default function MeetingCalendar() {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [rsvps, setRsvps] = useState<RSVP[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [newMeeting, setNewMeeting] = useState({
    title: '',
    description: '',
    date: '',
    time: '',
    location: '',
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMeetings();
  }, []);

  async function fetchMeetings() {
    if (!supabase) return;
    const { data: meetingsData } = await supabase.from('meetings').select('*').order('date', { ascending: true });
    const { data: rsvpsData } = await supabase.from('rsvps').select('*');
    setMeetings(meetingsData || []);
    setRsvps(rsvpsData || []);
    setLoading(false);
  }

  async function addMeeting(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    const { error } = await supabase.from('meetings').insert([newMeeting]);
    if (!error) {
      setNewMeeting({ title: '', description: '', date: '', time: '', location: '' });
      setShowModal(false);
      fetchMeetings();
    }
  }

  const today = new Date();
  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDay = new Date(currentYear, currentMonth, 1).getDay();

  const dates = [];
  for (let i = 0; i < firstDay; i++) {
    dates.push(null);
  }
  for (let i = 1; i <= daysInMonth; i++) {
    dates.push(i);
  }

  const getMeetingsForDate = (day: number) => {
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return meetings.filter(m => m.date === dateStr);
  };

  const getRsvpStats = (meetingId: string) => {
    const meetingRsvps = rsvps.filter(r => r.meeting_id === meetingId);
    const stats = { yes: 0, no: 0, maybe: 0 };
    meetingRsvps.forEach(r => {
      stats[r.status]++;
    });
    return stats;
  };

  const upcomingMeetings = meetings.filter(m => new Date(m.date) >= new Date());

  if (loading) return <div>Loading meetings...</div>;

  return (
    <div>
      <div className="grid grid-cols-7 gap-2 mb-4">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
          <div key={day} className="text-center font-bold text-sm">{day}</div>
        ))}
        {dates.map((day, index) => (
          <div
            key={index}
            className={`p-2 border rounded cursor-pointer ${day ? 'hover:bg-gray-100' : ''}`}
            onClick={() => day && setSelectedDate(`${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`)}
          >
            {day && (
              <>
                <div className="text-sm">{day}</div>
                {getMeetingsForDate(day).length > 0 && (
                  <div className="text-xs bg-blue-200 rounded px-1 mt-1">
                    {getMeetingsForDate(day).length} mtg{getMeetingsForDate(day).length > 1 ? 's' : ''}
                  </div>
                )}
              </>
            )}
          </div>
        ))}
      </div>
      <button
        onClick={() => setShowModal(true)}
        className="px-4 py-2 bg-blue-500 text-white rounded"
      >
        Add Meeting
      </button>
      {selectedDate && (
        <div className="mt-4">
          <h4 className="font-bold">Meetings on {selectedDate}</h4>
          {getMeetingsForDate(parseInt(selectedDate.split('-')[2])).map(meeting => (
            <div key={meeting.id} className="border p-2 mt-2 rounded">
              <h5 className="font-semibold">{meeting.title}</h5>
              <p>{meeting.time} {meeting.location && `at ${meeting.location}`}</p>
              {meeting.description && <p>{meeting.description}</p>}
            </div>
          ))}
        </div>
      )}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
          <div className="bg-white p-6 rounded-lg w-96">
            <h3 className="text-lg font-bold mb-4">Add New Meeting</h3>
            <form onSubmit={addMeeting}>
              <input
                type="text"
                placeholder="Title"
                value={newMeeting.title}
                onChange={e => setNewMeeting({...newMeeting, title: e.target.value})}
                className="w-full p-2 border rounded mb-2"
                required
              />
              <textarea
                placeholder="Description"
                value={newMeeting.description}
                onChange={e => setNewMeeting({...newMeeting, description: e.target.value})}
                className="w-full p-2 border rounded mb-2"
              />
              <input
                type="date"
                value={newMeeting.date}
                onChange={e => setNewMeeting({...newMeeting, date: e.target.value})}
                className="w-full p-2 border rounded mb-2"
                required
              />
              <input
                type="time"
                value={newMeeting.time}
                onChange={e => setNewMeeting({...newMeeting, time: e.target.value})}
                className="w-full p-2 border rounded mb-2"
                required
              />
              <input
                type="text"
                placeholder="Location"
                value={newMeeting.location}
                onChange={e => setNewMeeting({...newMeeting, location: e.target.value})}
                className="w-full p-2 border rounded mb-2"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-gray-300 rounded">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-500 text-white rounded">Add</button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      {/* UPCOMING MEETINGS WITH RSVP STATS */}
      <div className="mt-8">
        <h3 className="text-lg font-bold mb-4">Upcoming Meetings & RSVPs</h3>
        {upcomingMeetings.length === 0 ? (
          <p className="text-gray-500">No upcoming meetings</p>
        ) : (
          <div className="space-y-4">
            {upcomingMeetings.map(meeting => {
              const stats = getRsvpStats(meeting.id);
              const total = stats.yes + stats.no + stats.maybe;
              return (
                <div key={meeting.id} className="border p-4 rounded-lg">
                  <h4 className="font-semibold">{meeting.title}</h4>
                  <p className="text-sm text-gray-600">
                    {new Date(meeting.date).toLocaleDateString()} at {meeting.time}
                    {meeting.location && ` • ${meeting.location}`}
                  </p>
                  {meeting.description && <p className="text-sm text-gray-500 mt-1">{meeting.description}</p>}
                  <div className="mt-3 flex gap-4 text-sm">
                    <span className="text-green-600">Yes: {stats.yes}</span>
                    <span className="text-red-600">No: {stats.no}</span>
                    <span className="text-yellow-600">Maybe: {stats.maybe}</span>
                    <span className="text-gray-500">Total RSVPs: {total}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}