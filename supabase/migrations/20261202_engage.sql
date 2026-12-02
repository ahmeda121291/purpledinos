-- Engage board (/cards/engage): drafted replies and quote posts that a human posts by hand on X.
-- Nothing here posts. Service-role only (RLS on, no policies). Additive. Applied to production 2026-12-02.
create table if not exists public.engage_drafts (
  post_id text primary key,
  source text not null,              -- 'feed' (writers) or 'highlights' (team / league)
  drafts jsonb not null default '[]', -- [{format, text}]
  facts jsonb,
  created_at timestamptz not null default now()
);
create table if not exists public.engage_log (
  id bigserial primary key,
  post_id text not null,
  handle text,
  kind text not null check (kind in ('reply', 'quote')),
  text text,
  posted_at timestamptz not null default now()
);
create index if not exists engage_log_posted_at on public.engage_log (posted_at desc);
alter table public.engage_drafts enable row level security;
alter table public.engage_log enable row level security;
