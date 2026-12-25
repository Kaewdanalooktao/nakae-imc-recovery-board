-- Future migration target for NAKAE IMC RECOVERY BOARD (Supabase / PostgreSQL).
-- Mirrors src/types.ts. Clinical tables are separate from game tables.

create table patients (
  patient_id text primary key check (patient_id ~ '^IMC-0(0[1-9]|10)$'),
  hospital text not null,
  diagnosis text not null,
  symptoms text default '',
  onset_date date not null,
  discharge_date date,
  followup_start_date date not null,
  followup_end_date date,
  initial_adl smallint check (initial_adl between 0 and 20),
  initial_adl_source text check (initial_adl_source in ('registration','round1')),
  current_adl smallint check (current_adl between 0 and 20), -- derived from latest assessment
  character_settings jsonb not null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table assessments (
  assessment_id text primary key,
  patient_id text not null references patients(patient_id) on delete cascade,
  round_number smallint not null check (round_number between 1 and 20),
  assessment_date date not null check (assessment_date <= current_date),
  feeding smallint not null check (feeding between 0 and 2),
  grooming smallint not null check (grooming between 0 and 1),
  transfer smallint not null check (transfer between 0 and 3),
  toilet_use smallint not null check (toilet_use between 0 and 2),
  mobility smallint not null check (mobility between 0 and 3),
  dressing smallint not null check (dressing between 0 and 2),
  stairs smallint not null check (stairs between 0 and 2),
  bathing smallint not null check (bathing between 0 and 1),
  bowels smallint not null check (bowels between 0 and 2),
  bladder smallint not null check (bladder between 0 and 2),
  total_score smallint generated always as
    (feeding+grooming+transfer+toilet_use+mobility+dressing+stairs+bathing+bowels+bladder) stored,
  dependency_level text not null,
  criteria_version int not null,
  assessor text not null,
  note text default '',
  created_at timestamptz default now(),
  unique (patient_id, round_number)
);

create table assessment_revisions (
  id bigserial primary key,
  assessment_id text not null references assessments(assessment_id) on delete cascade,
  revised_at timestamptz default now(),
  revised_by text not null,
  reason text not null,
  previous jsonb not null
);

create table interpretation_criteria (
  version int primary key,
  bands jsonb not null,
  source text not null,
  changed_at timestamptz default now(),
  changed_by text not null,
  reason text not null
);

-- Game data (derived from assessment count only)
create table rewards (
  patient_id text primary key references patients(patient_id) on delete cascade,
  earned_coins smallint not null check (earned_coins between 0 and 20),
  achievements jsonb not null default '[]'
);

create table audit_log (
  id text primary key,
  ts timestamptz default now(),
  action text not null,
  patient_id text,
  detail text,
  by text
);
