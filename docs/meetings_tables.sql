create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  date date not null,
  time time not null,
  location text,
  audience_type text not null default 'all'
    check (audience_type in ('all', 'departments', 'teams', 'selected_students')),
  target_departments text[] not null default '{}',
  target_teams text[] not null default '{}',
  target_student_netids text[] not null default '{}',
  recipient_count integer not null default 0,
  created_by text default 'admin',
  created_at timestamptz not null default now()
);

alter table public.meetings
  add column if not exists audience_type text not null default 'all'
    check (audience_type in ('all', 'departments', 'teams', 'selected_students'));
alter table public.meetings add column if not exists target_departments text[] not null default '{}';
alter table public.meetings add column if not exists target_teams text[] not null default '{}';
alter table public.meetings
  add column if not exists target_student_netids text[] not null default '{}';
alter table public.meetings add column if not exists recipient_count integer not null default 0;

create table if not exists public.meeting_recipients (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  student_netid text not null,
  student_name text,
  department text,
  team text,
  delivery_status text not null default 'pending'
    check (delivery_status in ('pending', 'queued', 'sent', 'failed')),
  invited_at timestamptz not null default now(),
  unique (meeting_id, student_netid)
);

create table if not exists public.rsvps (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  student_netid text not null,
  status text not null check (status in ('yes', 'no', 'maybe')),
  responded_at timestamptz not null default now(),
  unique (meeting_id, student_netid)
);

alter table public.rsvps
  add column if not exists responded_at timestamptz not null default now();

create index if not exists meetings_date_idx on public.meetings(date);
create index if not exists meeting_recipients_student_idx
  on public.meeting_recipients(student_netid, meeting_id);
create index if not exists rsvps_student_idx on public.rsvps(student_netid, meeting_id);

-- Optional RLS starter policies
-- alter table public.meetings enable row level security;
-- alter table public.meeting_recipients enable row level security;
-- alter table public.rsvps enable row level security;
--
-- create policy "Students can view invited meetings"
-- on public.meetings for select using (true);
--
-- create policy "Students can view their recipients"
-- on public.meeting_recipients
-- for select using (auth.jwt() ->> 'email' = student_netid);
--
-- create policy "Students can manage their RSVPs"
-- on public.rsvps
-- for all using (auth.jwt() ->> 'email' = student_netid)
-- with check (auth.jwt() ->> 'email' = student_netid);
--
-- create policy "Admin can manage meetings"
-- on public.meetings
-- for all using (auth.jwt() ->> 'role' = 'admin' or auth.jwt() ->> 'email' = 'admin@icebrkr.com');
--
-- create policy "Admin can manage meeting recipients"
-- on public.meeting_recipients
-- for all using (auth.jwt() ->> 'role' = 'admin' or auth.jwt() ->> 'email' = 'admin@icebrkr.com');
--
-- create policy "Admin can view all rsvps"
-- on public.rsvps
-- for select using (auth.jwt() ->> 'role' = 'admin' or auth.jwt() ->> 'email' = 'admin@icebrkr.com');
