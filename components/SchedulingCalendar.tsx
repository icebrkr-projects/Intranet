"use client";

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

type AvailabilityData = {
  netid: string;
  data: {
    status?: string;
    startDate?: string;
    endDate?: string;
  };
};

export default function SchedulingCalendar() {
  const [freeDates, setFreeDates] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchAvailability() {
      if (!supabase) return;

      const { data: availabilities } = await supabase
        .from('availability')
        .select('netid, data');

      if (!availabilities) return;

      // Get all students
      const { data: students } = await supabase
        .from('students')
        .select('netid');

      if (!students) return;

      const studentNetids = students.map(s => s.netid);
      const totalStudents = studentNetids.length;

      // Group availability by date
      const dateMap: Record<string, number> = {};

      availabilities.forEach((av: AvailabilityData) => {
        const start = av.data.startDate;
        const end = av.data.endDate;
        const status = av.data.status;

        if (status === 'busy' && start && end) {
          const startDate = new Date(start);
          const endDate = new Date(end);
          for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
            const dateStr = d.toISOString().split('T')[0];
            dateMap[dateStr] = (dateMap[dateStr] || 0) + 1;
          }
        }
      });

      // Find dates where not all are busy, i.e., free dates
      const free = new Set<string>();
      const today = new Date();
      for (let i = 0; i < 30; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() + i);
        const dateStr = date.toISOString().split('T')[0];
        const busyCount = dateMap[dateStr] || 0;
        if (busyCount < totalStudents) {
          free.add(dateStr);
        }
      }

      setFreeDates(free);
      setLoading(false);
    }

    fetchAvailability();
  }, []);

  if (loading) return <div>Loading calendar...</div>;

  return (
    <div className="grid grid-cols-7 gap-2">
      {Array.from({ length: 30 }, (_, i) => {
        const date = new Date();
        date.setDate(date.getDate() + i);
        const dateStr = date.toISOString().split('T')[0];
        const isFree = freeDates.has(dateStr);
        return (
          <div
            key={i}
            className={`p-4 rounded-lg text-center text-sm font-bold ${
              isFree ? 'bg-green-200 text-green-800' : 'bg-red-200 text-red-800'
            }`}
          >
            {date.getDate()}
          </div>
        );
      })}
    </div>
  );
}