create table if not exists public.admins (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text,
  created_at timestamptz not null default now()
);

create index if not exists admins_email_idx on public.admins(email);

-- Example inserts
-- insert into public.admins (email, name) values
--   ('your-admin@srmist.edu.in', 'Admin Name');
