-- Daily follower counts and per-post reach for X, Instagram and Facebook (lib/socialStats.ts).
-- Read by the Purple Dinos stats hub. Server-only: RLS on, no policies.
create table if not exists public.social_stats (
  day date not null,
  platform text not null check (platform in ('x', 'ig', 'fb')),
  followers int,
  following int,
  posts int,
  detail jsonb not null default '{}'::jsonb,
  taken_at timestamptz not null default now(),
  primary key (day, platform)
);
alter table public.social_stats enable row level security;

create table if not exists public.social_post_stats (
  platform text not null check (platform in ('x', 'ig', 'fb', 'igs')),
  remote_id text not null,
  kind text,
  caption text,
  permalink text,
  posted_at timestamptz,
  views int,
  reach int,
  likes int,
  comments int,
  shares int,
  saves int,
  updated_at timestamptz not null default now(),
  primary key (platform, remote_id)
);
create index if not exists social_post_stats_posted on public.social_post_stats (posted_at desc);
alter table public.social_post_stats enable row level security;
