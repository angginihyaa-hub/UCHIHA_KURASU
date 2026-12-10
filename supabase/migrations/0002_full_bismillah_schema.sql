-- Full Bismillah Lulus Semua extensions: 27 seeded members, saved step drafts, highlight_targets, activity logs
alter table public.students
  add column if not exists member_id text,
  add column if not exists needs_setup boolean not null default false,
  add column if not exists last_login_at timestamptz,
  add column if not exists last_active_at timestamptz,
  add column if not exists saved_drafts jsonb not null default '{}'::jsonb;

create unique index if not exists idx_students_member_id_unique
  on public.students (member_id)
  where member_id is not null;

alter table public.questions
  add column if not exists highlight_targets jsonb,
  alter column points type double precision using points::double precision;

alter table public.active_exams
  add column if not exists current_index integer not null default 0,
  add column if not exists updated_at timestamptz not null default now();

alter table public.exam_attempts
  drop constraint if exists exam_attempts_username_fkey;

create table if not exists public.deleted_seeded_members (
  member_id text primary key,
  deleted_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key,
  type text not null,
  username text not null,
  full_name text not null,
  timestamp timestamptz not null default now(),
  detail text,
  step_number integer,
  score integer,
  passed boolean
);

create index if not exists idx_activity_logs_timestamp
  on public.activity_logs (timestamp desc);

alter table public.deleted_seeded_members enable row level security;
alter table public.activity_logs enable row level security;
