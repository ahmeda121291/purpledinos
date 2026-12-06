-- Chart Reels (Dec 6, 2026): the data behind the daily chart video.
-- Mon leader race (video_race), Tue Record Watch pace (video_totals + video_series), Wed duel (video_career),
-- Thu countdown (video_countdown), Fri trend (video_trend), Sat count-up (video_countup), Sun weekly race.
-- Regular season, as a Raptor, everywhere.

-- Franchise totals in one stat, with whether the player has played for Toronto this season.
create or replace function public.video_totals(p_stat text, p_season text)
returns table(full_name text, total bigint, games bigint, is_current boolean)
language sql stable security definer set search_path = public as $$
  select g.full_name,
    sum(case p_stat when 'pts' then g.pts when 'reb' then g.reb when 'ast' then g.ast when 'stl' then g.stl
                    when 'blk' then g.blk when 'fg3m' then g.fg3m when 'gp' then 1 else 0 end)::bigint,
    count(*)::bigint,
    bool_or(g.season_id = p_season)
  from v_player_games g where g.season_type = 'Regular Season'
  group by 1 order by 2 desc;
$$;

-- One player's running total, game by game as a Raptor.
create or replace function public.video_series(p_name text, p_stat text)
returns table(n bigint, cum bigint)
language sql stable security definer set search_path = public as $$
  select row_number() over (order by g.game_date, g.game_id),
    sum(case p_stat when 'pts' then g.pts when 'reb' then g.reb when 'ast' then g.ast when 'stl' then g.stl
                    when 'blk' then g.blk when 'fg3m' then g.fg3m when 'gp' then 1 else 0 end) over (order by g.game_date, g.game_id)::bigint
  from v_player_games g where g.season_type = 'Regular Season' and g.full_name = p_name
  order by 1;
$$;

-- Career as a Raptor, per game, for the duel.
create or replace function public.video_career(p_names text[])
returns table(full_name text, gp bigint, ppg numeric, rpg numeric, apg numeric, ts numeric, gmsc numeric, pm numeric, wpct numeric, first_season text, last_season text)
language sql stable security definer set search_path = public as $$
  select g.full_name, count(*),
    round(avg(g.pts), 1), round(avg(g.reb), 1), round(avg(g.ast), 1),
    round(100 * sum(g.pts)::numeric / nullif(2 * (sum(g.fga) + 0.44 * sum(g.fta)), 0), 1),
    round(avg(g.game_score), 1), round(avg(g.plus_minus), 1),
    round(100.0 * count(*) filter (where g.wl = 'W') / count(*), 1),
    min(g.season_id), max(g.season_id)
  from v_player_games g where g.season_type = 'Regular Season' and g.full_name = any(p_names)
  group by 1;
$$;

-- Top five for a count-up: franchise totals that the leader race doesn't cover.
create or replace function public.video_countup(p_kind text)
returns table(full_name text, v bigint)
language sql stable security definer set search_path = public as $$
  select g.full_name,
    (case p_kind
      when 'g30' then count(*) filter (where g.pts >= 30)
      when 'g40' then count(*) filter (where g.pts >= 40)
      when 'dd' then count(*) filter (where (case when g.pts >= 10 then 1 else 0 end + case when g.reb >= 10 then 1 else 0 end + case when g.ast >= 10 then 1 else 0 end
                                            + case when g.stl >= 10 then 1 else 0 end + case when g.blk >= 10 then 1 else 0 end) >= 2)
      when 'wins' then count(*) filter (where g.wl = 'W')
      when 'ftm' then sum(g.ftm)
      when 'oreb' then sum(g.oreb)
      when 'pm' then sum(g.plus_minus)
      when 'g2010' then count(*) filter (where g.pts >= 20 and g.reb >= 10)
      when 'g10a' then count(*) filter (where g.ast >= 10)
      else 0 end)::bigint v
  from v_player_games g where g.season_type = 'Regular Season'
  group by 1 order by 2 desc nulls last limit 5;
$$;

-- Top five for a countdown, one entry per player. label = name, sub = season or game, v = the number.
create or replace function public.video_countdown(p_kind text)
returns table(full_name text, sub text, v numeric, detail text)
language sql stable security definer set search_path = public as $$
  with s as (
    select x.full_name, x.season_id sub,
      (case p_kind when 'gmsc' then x.gmsc when 'ts' then x.ts_pct when 'per' then x.per when 'stocks' then x.stocks36
                   when 'astpct' then x.ast_pct when 'g30' then x.g30 when 'fg3pg' then x.fg3pg when 'relts' then x.rel_ts end)::numeric v,
      format('%s pts, %s reb, %s ast in %s games', x.ppg, x.rpg, x.apg, x.gp) detail
    from v_player_seasons x
    where p_kind <> 'game' and x.gp >= 50
      and (p_kind not in ('ts', 'relts') or (x.ppg >= 18 and x.usg_pct >= 22))
      and (p_kind not in ('per', 'astpct', 'stocks') or x.mpg >= 24)
  ),
  gm as (
    select g.full_name, to_char(g.game_date, 'Mon FMDD, YYYY') || ' vs ' || g.opponent_abbr sub, g.game_score::numeric v,
      format('%s pts, %s reb, %s ast', g.pts, g.reb, g.ast) detail
    from v_player_games g where p_kind = 'game' and g.season_type = 'Regular Season'
  ),
  best as (
    select distinct on (a.full_name) a.* from (select * from s union all select * from gm) a where a.v is not null order by a.full_name, a.v desc
  )
  select * from best order by v desc limit 5;
$$;

-- This season vs the last 10 games, per current Raptor (15+ minutes a game, 10+ games).
create or replace function public.video_trend(p_season text)
returns table(full_name text, gp bigint, mpg numeric,
  ts_season numeric, ts_last numeric, usg_season numeric, usg_last numeric, gmsc_season numeric, gmsc_last numeric,
  pm_season numeric, pm_last numeric, r3_season numeric, r3_last numeric)
language sql stable security definer set search_path = public as $$
  with g as (
    select x.*, row_number() over (partition by x.full_name order by x.game_date desc) rn
    from v_player_games x where x.season_type = 'Regular Season' and x.season_id = p_season and x.minutes > 0
  )
  select g.full_name, count(*), round(avg(g.minutes), 1),
    round(100 * sum(g.pts)::numeric / nullif(2 * (sum(g.fga) + 0.44 * sum(g.fta)), 0), 1),
    round(100 * sum(g.pts) filter (where rn <= 10)::numeric / nullif(2 * (sum(g.fga) filter (where rn <= 10) + 0.44 * sum(g.fta) filter (where rn <= 10)), 0), 1),
    round(100 * avg(g.usg_pct), 1), round(100 * avg(g.usg_pct) filter (where rn <= 10), 1), -- usg_pct is stored as a fraction
    round(avg(g.game_score), 1), round(avg(g.game_score) filter (where rn <= 10), 1),
    round(avg(g.plus_minus), 1), round(avg(g.plus_minus) filter (where rn <= 10), 1),
    round(100 * sum(g.fg3a)::numeric / nullif(sum(g.fga), 0), 1),
    round(100 * sum(g.fg3a) filter (where rn <= 10)::numeric / nullif(sum(g.fga) filter (where rn <= 10), 0), 1)
  from g group by 1
  having count(*) >= 10 and avg(g.minutes) >= 15
  order by 3 desc;
$$;

grant execute on function public.video_totals(text, text), public.video_series(text, text), public.video_career(text[]),
  public.video_countup(text), public.video_countdown(text), public.video_trend(text) to anon, authenticated, service_role;

-- The new compositions.
alter table public.social_videos drop constraint if exists social_videos_comp_check;
alter table public.social_videos add constraint social_videos_comp_check
  check (comp = any (array['final', 'raptordle', 'race', 'quote', 'pace', 'duel', 'countdown', 'trend', 'countup']));
