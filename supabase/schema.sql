-- ResumePilot database schema for Supabase (Postgres)
-- Run this in Supabase Dashboard -> SQL Editor -> New query -> paste -> Run.
--
-- Design principle (see product doc Section 12/13): personal info and resume
-- content live in separate tables from the start, and the aggregation table
-- never stores raw free text - only extracted signals. This makes
-- "identity never reaches the analytics layer" a property of the schema,
-- not something enforced only by application code.

-- ---------- profiles (identity - never touched by aggregation) ----------
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  phone text,
  location text,
  linkedin_url text,
  data_consent boolean not null default false,
  consent_updated_at timestamptz default now(),
  created_at timestamptz default now()
);

alter table profiles enable row level security;

create policy "Users can view own profile"
  on profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on profiles for update
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on profiles for insert
  with check (auth.uid() = id);


-- ---------- resumes (content - keyed by user but logically separate) ----------
create table if not exists resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null default 'My Resume',
  is_master boolean not null default false,
  summary text,
  education jsonb not null default '[]',
  experience jsonb not null default '[]',
  skills text,
  certifications jsonb not null default '[]',
  projects jsonb not null default '[]',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table resumes enable row level security;

create policy "Users can manage own resumes"
  on resumes for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);


-- ---------- tailored_variants (a resume + a specific job description) ----------
create table if not exists tailored_variants (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references resumes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  company_name text,
  job_description text,
  tailored_summary text,
  tailored_bullets jsonb not null default '{}',
  matched_skills jsonb not null default '[]',
  missing_keywords jsonb not null default '[]',
  cover_letter text,
  created_at timestamptz default now()
);

alter table tailored_variants enable row level security;

create policy "Users can manage own tailored variants"
  on tailored_variants for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);


-- ---------- aggregation_signals (anonymized - NO foreign key to identity) ----------
-- Intentionally has no user_id / profile reference. Written only by the
-- server-side route using the service_role key, only when the user's
-- profiles.data_consent = true at write time (checked in app/api/extract-signals).
-- This table is what would ever be queried to build a sellable insights product.
create table if not exists aggregation_signals (
  id bigint generated always as identity primary key,
  title_tokens text[] not null default '{}',
  skill_tokens text[] not null default '{}',
  matched_skill_tokens text[] not null default '{}',
  missing_keyword_tokens text[] not null default '{}',
  top_jd_terms text[] not null default '{}',
  extracted_at timestamptz default now()
);

-- No RLS needed for direct user access since the browser never reads/writes
-- this table directly - only the server-side service_role key touches it.
-- Lock it down anyway so an anon key can never read it even by mistake.
alter table aggregation_signals enable row level security;
-- (No policies created = no access via anon/authenticated roles, only service_role.)


-- ---------- helper view for k-anonymity-safe querying (Section 12.3) ----------
-- Example: skill frequency, only returned if at least 25 underlying rows
-- contributed to that skill. Extend this pattern for any sliced query before
-- it's ever exposed in an external insights product.
create or replace view skill_frequency_safe as
select skill, count(*) as n
from aggregation_signals, unnest(skill_tokens) as skill
group by skill
having count(*) >= 25;
