-- Raptors lineups rebuilt from ESPN play-by-play (lib/lineups.ts).
-- stats.nba.com stopped answering our proxy on Nov 28, which froze the old `lineups` table.
-- One row per game per unit (5, 3 or 2 Raptors on the floor together); the season view sums them.
create table if not exists public.lineup_games (
  game_id text not null references public.games (game_id) on update cascade on delete cascade,
  group_size int not null check (group_size in (2, 3, 5)),
  group_id text not null,             -- "-id1-id2-…-", ids ascending, same shape as the NBA's GROUP_ID
  player_ids bigint[] not null,
  player_names text[] not null,       -- "I. Quickley", same order as player_ids
  seconds int not null,
  poss_for numeric not null,          -- FGA - OREB + TOV + 0.44 * FTA, while the unit was on the floor
  poss_against numeric not null,
  pts_for int not null,
  pts_against int not null,
  updated_at timestamptz not null default now(),
  primary key (game_id, group_size, group_id)
);
alter table public.lineup_games enable row level security;
drop policy if exists "public read" on public.lineup_games;
create policy "public read" on public.lineup_games for select using (true);

-- One row per game we tried to read: the post-game job skips games that are done and retries failures hourly.
create table if not exists public.lineup_sources (
  game_id text primary key references public.games (game_id) on update cascade on delete cascade,
  espn_event_id text,
  ok boolean not null default false,
  detail jsonb not null default '{}'::jsonb,   -- checks: tracked minutes vs box score, points vs final score
  checked_at timestamptz not null default now()
);
alter table public.lineup_sources enable row level security;

-- Season lineups in the shape the site already reads. ESPN-built seasons come from lineup_games;
-- older seasons keep the NBA's own numbers from the `lineups` table.
create or replace view public.v_lineups with (security_invoker = on) as
with espn as (
  select g.season_id, lg.group_size, lg.group_id,
         (array_agg(lg.player_ids))[1] as player_ids,
         (array_agg(lg.player_names))[1] as player_names,
         sum(lg.seconds) as seconds,
         sum(lg.poss_for) as poss_for, sum(lg.poss_against) as poss_against,
         sum(lg.pts_for) as pts_for, sum(lg.pts_against) as pts_against,
         count(*) as gp,
         count(*) filter (where g.wl = 'W') as w,
         count(*) filter (where g.wl = 'L') as l,
         max(lg.updated_at) as updated_at
  from public.lineup_games lg join public.games g using (game_id)
  where g.season_type = 'Regular Season'
  group by 1, 2, 3
)
select season_id, group_size, group_id, player_ids,
       round(seconds / 60.0, 1) as minutes,
       round((poss_for + poss_against) / 2.0) as possessions,
       -- Like the NBA, one possession count (the average of both teams') for both ratings.
       round(200.0 * pts_for / nullif(poss_for + poss_against, 0), 1) as off_rtg,
       round(200.0 * pts_against / nullif(poss_for + poss_against, 0), 1) as def_rtg,
       round(200.0 * (pts_for - pts_against) / nullif(poss_for + poss_against, 0), 1) as net_rtg,
       jsonb_build_object('GROUP_NAME', array_to_string(player_names, ' - '), 'GP', gp, 'W', w, 'L', l,
         'PTS_FOR', pts_for, 'PTS_AGAINST', pts_against, 'SOURCE', 'espn') as raw,
       false as garbage_filtered, updated_at
from espn
union all
select l.season_id, l.group_size, l.group_id, l.player_ids::bigint[], l.minutes, l.possessions, l.off_rtg, l.def_rtg, l.net_rtg,
       l.raw, l.garbage_filtered, l.updated_at
from public.lineups l
where not exists (select 1 from public.lineup_games lg join public.games g using (game_id) where g.season_id = l.season_id);

grant select on public.v_lineups to anon, authenticated;

create or replace view public.v_seasons with (security_invoker = on) as
select s.season_id, s.wins, s.losses, s.playoff_result,
       exists (select 1 from public.v_lineups l where l.season_id = s.season_id) as has_lineups
from public.seasons s;
