-- Initial TO Uchiha Schema
create table if not exists public.admins (
  username text primary key,
  password_hash text not null,
  claimed_at timestamptz not null default now()
);

create table if not exists public.students (
  username text primary key,
  full_name text not null,
  password_hash text not null,
  unlocked_step integer not null default 1 check (unlocked_step >= 1),
  kicked_flag boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.user_sessions (
  sid uuid primary key,
  username text not null,
  role text not null check (role in ('student', 'admin')),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null,
  kicked boolean not null default false,
  kick_reason text
);

create index if not exists idx_user_sessions_username_role
  on public.user_sessions (username, role);
create index if not exists idx_user_sessions_expires_at
  on public.user_sessions (expires_at);

create table if not exists public.steps (
  step_number integer primary key check (step_number >= 1),
  title text not null,
  subtitle text not null default '',
  duration_minutes integer not null default 60 check (duration_minutes >= 5 and duration_minutes <= 180),
  passing_score integer not null default 220 check (passing_score >= 1),
  max_score integer not null default 250 check (max_score >= 1),
  created_at timestamptz not null default now()
);

create table if not exists public.questions (
  id text primary key,
  step_number integer not null references public.steps (step_number) on delete cascade,
  section text not null check (section in ('MOJI_GOI', 'KAIWA_HYOGEN', 'CHOKAI', 'DOKKAI')),
  sort_order integer not null default 0,
  points integer,
  prompt_jp text not null,
  prompt_id text not null default '',
  options jsonb not null,
  option_images jsonb,
  correct_index integer not null check (correct_index >= 0 and correct_index <= 3),
  explanation text not null,
  option_explanations jsonb,
  wrong_reasons jsonb,
  image_url text,
  image_caption text,
  image_quality_mode text,
  audio_url text,
  audio_script_jp text,
  audio_script_id text,
  max_audio_plays integer,
  created_at timestamptz not null default now()
);

create index if not exists idx_questions_step_order
  on public.questions (step_number, sort_order, created_at);

create table if not exists public.active_exams (
  username text primary key references public.students (username) on delete cascade,
  attempt_id uuid not null,
  step_number integer not null references public.steps (step_number) on delete cascade,
  started_at timestamptz not null,
  expires_at timestamptz not null,
  answers jsonb not null default '{}'::jsonb,
  flagged jsonb not null default '[]'::jsonb,
  audio_play_counts jsonb not null default '{}'::jsonb
);

create index if not exists idx_active_exams_step_number
  on public.active_exams (step_number);

create table if not exists public.exam_attempts (
  id uuid primary key,
  username text not null,
  full_name text not null,
  step_number integer not null,
  step_title text not null,
  started_at timestamptz not null,
  submitted_at timestamptz not null,
  duration_seconds_used integer not null,
  auto_submitted boolean not null default false,
  score integer not null,
  max_score integer not null,
  passing_score integer not null,
  passed boolean not null,
  correct_count integer not null,
  total_questions integer not null,
  section_breakdown jsonb not null,
  evaluations jsonb not null
);

create index if not exists idx_exam_attempts_username_submitted
  on public.exam_attempts (username, submitted_at desc);
create index if not exists idx_exam_attempts_submitted_at
  on public.exam_attempts (submitted_at desc);

alter table public.admins enable row level security;
alter table public.students enable row level security;
alter table public.user_sessions enable row level security;
alter table public.steps enable row level security;
alter table public.questions enable row level security;
alter table public.active_exams enable row level security;
alter table public.exam_attempts enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'exam-media',
  'exam-media',
  false,
  20971520,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'audio/mpeg',
    'audio/wav',
    'audio/mp4',
    'audio/ogg',
    'audio/webm'
  ]
)
on conflict (id) do nothing;
