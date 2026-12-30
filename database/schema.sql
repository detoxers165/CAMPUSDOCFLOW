-- CampusDocFlow PostgreSQL / Supabase schema
-- Run this in Supabase SQL Editor (or let the backend auto-create these tables on startup when DATABASE_URL is set).

create table if not exists public.cdf_users (
  email text primary key,
  name text not null,
  role text not null default 'member',
  institution text not null,
  institution_id text not null,
  salt text not null,
  password_hash text not null,
  status text not null default 'active',
  created_at timestamptz not null default now()
);

create index if not exists idx_cdf_users_inst on public.cdf_users (institution_id);

create table if not exists public.cdf_applications (
  id text primary key,
  institution_id text not null,
  institution text not null,
  applicant_name text not null,
  email text not null,
  workflow text not null default 'admission',
  reference_number text not null default '',
  status text not null default 'draft',
  documents jsonb not null default '[]'::jsonb,
  report jsonb,
  review jsonb,
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_cdf_apps_inst on public.cdf_applications (institution_id, created_at desc);

create table if not exists public.cdf_workflows (
  institution_id text not null,
  name text not null,
  required jsonb not null,
  compare jsonb not null,
  criteria jsonb,
  updated_at timestamptz not null default now(),
  primary key (institution_id, name)
);

alter table public.cdf_workflows add column if not exists criteria jsonb;

-- Enable RLS and block public PostgREST (anon/authenticated) access; Express backend connects as owner/postgres.
alter table public.cdf_users enable row level security;
alter table public.cdf_applications enable row level security;
alter table public.cdf_workflows enable row level security;

revoke all on table public.cdf_users from anon, authenticated;
revoke all on table public.cdf_applications from anon, authenticated;
revoke all on table public.cdf_workflows from anon, authenticated;
