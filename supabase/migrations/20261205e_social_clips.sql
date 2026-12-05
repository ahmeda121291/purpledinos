-- Native clips for the Purple Dinos Desk's Instagram and Facebook tabs (Dec 5, 2026).
-- Instagram: public Reels of team and media accounts, read with Meta's Business Discovery API.
-- YouTube: the Raptors channel's public RSS feed (a YouTube link plays inline on Facebook).
-- Only links and captions are kept. No video is downloaded or re-uploaded; the owner shares the original by hand.
create table if not exists public.social_clips (
  id text primary key,                 -- 'ig:<media id>' or 'yt:<video id>'
  source text not null check (source in ('ig', 'yt')),
  account text not null,               -- Instagram username or YouTube channel name
  url text not null,                   -- permalink to the original post
  caption text,
  media_type text,                     -- REELS / VIDEO / youtube
  posted_at timestamptz not null,
  likes int, comments int, views int,
  kind text,                           -- presser | highlight | other (from the caption)
  hidden boolean not null default false,
  fetched_at timestamptz not null default now()
);
create index if not exists social_clips_posted on public.social_clips (posted_at desc);
alter table public.social_clips enable row level security;

insert into public.app_settings (key, value) values
  ('clips_ig_accounts', 'raptors,sportsnet,tsn_official,nba'),
  ('clips_yt_handle', 'Raptors')
on conflict (key) do nothing;
