create table if not exists public.student_profiles (
  id uuid primary key default gen_random_uuid(),
  student_netid text,
  registration_number text not null unique,
  avatar_url text default '',
  github_url text default '',
  linkedin_url text default '',
  instagram_handle text default '',
  skills jsonb not null default '[]'::jsonb,
  primary_domain text not null default 'Artificial Intelligence',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_student_profiles_netid
  on public.student_profiles (student_netid);

create or replace function public.set_student_profiles_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_student_profiles_updated_at on public.student_profiles;

create trigger trg_student_profiles_updated_at
before update on public.student_profiles
for each row
execute function public.set_student_profiles_updated_at();

alter table public.student_profiles
  add column if not exists avatar_url text default '';

insert into storage.buckets (id, name, public)
values ('student-profile-images', 'student-profile-images', true)
on conflict (id) do nothing;

drop policy if exists "Public can view student profile images" on storage.objects;

create policy "Public can view student profile images"
on storage.objects
for select
to public
using (bucket_id = 'student-profile-images');
