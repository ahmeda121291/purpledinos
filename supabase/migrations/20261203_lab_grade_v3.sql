-- Lab grade v3: from 2026-12-03 on, single-game plus-minus no longer counts, and the letter
-- cutoffs are re-curved on the same ~2,500 Raptors games (since 2023-10) scored without it, so
-- each letter still covers the same share of nights. Games before 2026-12-03 keep the exact
-- v2 score and letter, so no past grade changes.
-- Additive: new functions only. Nothing existing is replaced. Applied to production 2026-12-03.
-- The site starts using these when the code that calls game_grades2 / player_fan_grades2 /
-- player_career2 ships. 20261203_lab_grade_v3_ship.sql moves the Stats Lab view over at ship.

create or replace function public.lab_score3(gmsc numeric, mins numeric, pm numeric, pts numeric, fga numeric, fta numeric, gdate date)
returns numeric language sql immutable as $$
  select lab_score2(gmsc, mins, case when gdate >= date '2026-12-03' then 0 else pm end, pts, fga, fta)
$$;

create or replace function public.lab_letter3(sc numeric, mins numeric, gdate date)
returns text language sql immutable as $$
  select case
    when gdate < date '2026-12-03' then lab_letter2(sc, mins)
    when coalesce(mins,0) < 8 then 'INC'
    when sc >= 25.0 then 'A+' when sc >= 20.2 then 'A' when sc >= 16.2 then 'B+' when sc >= 12.1 then 'B'
    when sc >= 8.3 then 'C+' when sc >= 5.1 then 'C' when sc >= 1.3 then 'D' else 'F' end
$$;

create or replace function public.game_grades2(p_game text)
returns table(player_id bigint, full_name text, minutes numeric, pts integer, reb integer, ast integer, stl integer, blk integer, tov integer, fgm integer, fga integer, plus_minus integer, game_score numeric, ts_pct numeric, lab text, lab_score numeric, fan text, fan_avg numeric, votes bigint)
language sql stable security definer set search_path to 'public' as $$
  select v.player_id, v.full_name, round(v.minutes,1), v.pts, v.reb, v.ast, v.stl, v.blk, v.tov, v.fgm, v.fga, v.plus_minus,
         round(v.game_score,1), round(100*v.ts_pct,1),
         lab_letter3(lab_score3(v.game_score, v.minutes, v.plus_minus, v.pts, v.fga, v.fta, v.game_date), v.minutes, v.game_date),
         lab_score3(v.game_score, v.minutes, v.plus_minus, v.pts, v.fga, v.fta, v.game_date),
         points_grade(avg(grade_points(f.grade))), round(avg(grade_points(f.grade)),2), count(f.grade)
  from v_player_games v left join fan_grades f on f.game_id = v.game_id and f.player_id = v.player_id
  where v.game_id = p_game and coalesce(v.minutes,0) > 0
  group by v.player_id, v.full_name, v.minutes, v.pts, v.reb, v.ast, v.stl, v.blk, v.tov, v.fgm, v.fga, v.fta, v.plus_minus, v.game_score, v.ts_pct, v.game_date
  order by v.minutes desc nulls last
$$;

create or replace function public.player_fan_grades2(p_id bigint, p_limit integer default 10)
returns table(game_id text, game_date date, opponent_abbr text, lab text, fan text, votes bigint)
language sql stable security definer set search_path to 'public' as $$
  select v.game_id, v.game_date, v.opponent_abbr,
         lab_letter3(lab_score3(v.game_score, v.minutes, v.plus_minus, v.pts, v.fga, v.fta, v.game_date), v.minutes, v.game_date),
         points_grade(avg(grade_points(f.grade))), count(f.grade)
  from v_player_games v left join fan_grades f on f.game_id = v.game_id and f.player_id = v.player_id
  where v.player_id = p_id and coalesce(v.minutes,0) > 0
  group by v.game_id, v.game_date, v.opponent_abbr, v.game_score, v.minutes, v.plus_minus, v.pts, v.fga, v.fta
  order by v.game_date desc limit p_limit
$$;

create or replace function public.player_career2(p_id bigint)
returns table(gp bigint, mpg numeric, ppg numeric, rpg numeric, apg numeric, spg numeric, bpg numeric, ts_pct numeric, usg_pct numeric, gmsc numeric, best_gmsc numeric, season_gpa numeric, season_lab text, season_games bigint)
language sql stable security definer set search_path to 'public' as $$
  with g as (select * from v_player_games where player_id = p_id and season_type = 'Regular Season' and coalesce(minutes,0) > 0),
  cur as (select max(season_id) s from seasons),
  sg as (select grade_points(lab_letter3(lab_score3(game_score, minutes, plus_minus, pts, fga, fta, game_date), minutes, game_date)) gp from g, cur where g.season_id = cur.s and minutes >= 8)
  select count(*), round(avg(minutes),1), round(avg(pts),1), round(avg(reb),1), round(avg(ast),1), round(avg(stl),1), round(avg(blk),1),
         round(100.0*sum(pts)/nullif(2*(sum(fga)+0.44*sum(fta)),0),1), round(100*avg(usg_pct),1), round(avg(game_score),1), round(max(game_score),1),
         (select round(avg(gp),2) from sg), (select points_grade(avg(gp)) from sg), (select count(*) from sg)
  from g
$$;
