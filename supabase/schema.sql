-- Run this once in Supabase: Dashboard → SQL Editor → paste → Run.
-- Replaces the Base44 "InviteLink" and "Mailbox" entities, plus a new "workers"
-- table for Google-signed-in employees and their Gmail tokens.

create extension if not exists pgcrypto;

create table if not exists workers (
  id uuid primary key default gen_random_uuid(),
  google_sub text unique not null,
  email text not null,
  name text,
  access_token text,
  refresh_token text,
  token_expiry timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists invite_links (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  label text not null,
  owner_name text,
  expires_at timestamptz,
  status text not null default 'active' check (status in ('active', 'closed')),
  created_at timestamptz not null default now()
);

create table if not exists mailboxes (
  id uuid primary key default gen_random_uuid(),
  link_id uuid references invite_links(id) on delete set null,
  link_code text,
  link_label text,
  worker_id uuid references workers(id) on delete cascade,
  employee_name text,
  employee_email text,
  status text not null default 'connected' check (status in ('connected', 'revoked')),
  connected_at timestamptz,
  revoked_at timestamptz
);

create index if not exists mailboxes_status_idx on mailboxes (status);
create index if not exists mailboxes_worker_idx on mailboxes (worker_id);
create index if not exists mailboxes_link_idx on mailboxes (link_id);

-- Row Level Security: ON, with no policies for the anon/public role. The app
-- only ever talks to Supabase with the service-role (secret) key from server
-- code, which bypasses RLS entirely — this just guarantees nothing else can
-- read these tables if a browser ever ends up with the wrong key.
alter table workers enable row level security;
alter table invite_links enable row level security;
alter table mailboxes enable row level security;
