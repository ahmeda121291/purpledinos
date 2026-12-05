-- Video jobs for the Reels (video/ renders them; lib/video/jobs.ts queues them). Server-only: RLS on, no policies.
-- The site saves a job with its props; the "Render videos" GitHub workflow reads queued jobs from
-- /api/social/videos/queue, renders them and uploads <file>.mp4 to the repo's "videos" release;
-- the site notices the file and marks the job rendered. No secrets leave Vercel.
create table if not exists public.social_videos (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,            -- final:<game_id> · raptordle:<date> · race:<stat>:<date> · quote:<game_id>
  comp text not null check (comp in ('final', 'raptordle', 'race', 'quote')),
  file text not null unique,           -- <comp>-<slug>.mp4 in the "videos" release
  props jsonb not null,
  caption text not null default '',
  status text not null default 'queued' check (status in ('queued', 'rendered', 'failed', 'skipped')),
  error text,
  created_at timestamptz not null default now(),
  rendered_at timestamptz
);
create index if not exists social_videos_status on public.social_videos (status, created_at desc);
alter table public.social_videos enable row level security;

-- Ahmed said ship (Dec 5). Starts in preview (renders, no posting) until the first test renders check out.
-- 'live' also posts them on the approved cadence.
insert into public.app_settings (key, value) values ('video_mode', 'preview') on conflict (key) do nothing;

-- Season-by-season running totals as a Raptor (regular season) for the stat race. Only players who
-- were ever in the top 9 at the end of some season, to keep the payload small.
create or replace function public.video_race(p_stat text)
returns table (season_id text, full_name text, cum bigint)
language sql stable security definer set search_path = public as $$
  with s as (
    select g.full_name, g.season_id,
      sum(case p_stat when 'pts' then g.pts when 'reb' then g.reb when 'ast' then g.ast when 'stl' then g.stl
                      when 'blk' then g.blk when 'fg3m' then g.fg3m when 'gp' then 1 else 0 end)::bigint v
    from v_player_games g where g.season_type ilike 'regular%' group by 1, 2
  ),
  seasons as (select distinct s.season_id from s),
  grid as (
    select p.full_name, se.season_id, (select coalesce(sum(s2.v), 0) from s s2 where s2.full_name = p.full_name and s2.season_id <= se.season_id)::bigint cum
    from (select distinct s.full_name from s) p cross join seasons se
  ),
  r as (select g.*, rank() over (partition by g.season_id order by g.cum desc) rk from grid g where g.cum > 0),
  keep as (select distinct r.full_name from r where r.rk <= 9)
  select r.season_id, r.full_name, r.cum from r join keep using (full_name) order by r.season_id, r.cum desc;
$$;
revoke all on function public.video_race(text) from public, anon, authenticated;
grant execute on function public.video_race(text) to service_role;
