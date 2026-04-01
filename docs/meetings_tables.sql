-- Create meetings table
create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  date date not null,
  time time not null,
  location text,
  created_by text default 'admin',
  created_at timestamptz not null default now()
);

-- Create rsvps table
create table if not exists public.rsvps (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid references public.meetings(id) on delete cascade,
  student_netid text not null,
  status text not null check (status in ('yes', 'no', 'maybe')),
  responded_at timestamptz not null default now(),
  unique(meeting_id, student_netid)
);

-- Enable RLS
-- alter table public.meetings enable row level security;
-- alter table public.rsvps enable row level security;

-- Policies for meetings (admin can do everything, students can read)
-- create policy "Admin can manage meetings" on public.meetings
--   for all using (auth.jwt() ->> 'role' = 'admin' or auth.jwt() ->> 'email' = 'admin@icebrkr.com');

-- create policy "Students can view meetings" on public.meetings
--   for select using (true);

-- Policies for rsvps (students can manage their own, admin can view all)
-- create policy "Students can manage their rsvps" on public.rsvps
--   for all using (auth.jwt() ->> 'email' = student_netid);

-- create policy "Admin can view all rsvps" on public.rsvps
--   for select using (auth.jwt() ->> 'role' = 'admin' or auth.jwt() ->> 'email' = 'admin@icebrkr.com');