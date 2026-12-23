# Purple Dinos

**Raptors basketball, by the numbers.** A fully automated Toronto Raptors fan brand: the site at **[purpledinos.ca](https://www.purpledinos.ca)** plus **[@PurpleDinosTO](https://x.com/PurpleDinosTO)** on X, **[@purpledinosto](https://www.instagram.com/purpledinosto/)** on Instagram and the **[Purple Dinos](https://www.facebook.com/profile.php?id=61597246920131)** Facebook Page. Almost everything (stats, grades, posts, emails, the daily game) runs without a human.

Owner: Ahmed Awad (ahmed@purpledinos.ca). Last updated: Dec 5, 2026.

---


**Dec 10 2026 refocus: Play, Pick, Grade.** The site has three habits: Raptordle (daily), picks (game day) and grades (after the game). The main nav is those three verbs (Play = `/raptordle`, Pick = `/play`, Grade = `/grades`); Stats Lab, Schedule, Players, Previews, Feed, Pods, Archives and Email live under More. The home page leads with whichever habit is live (`lib/heroPlan.ts` `habit` + `leadHabit`): picks on game day, grade it plus your score against the Lab after a final, Raptordle on other days; during a game the live scoreboard leads. Fan Diagnosis, Ask the Lab, Get on the Wire and the 6ix Pack were cut: their pages are gone and old URLs 308 (`/fan` → `/`, `/ask` and `/pack` → `/stats-lab`, `/wire` → `/feed`, set in `next.config.ts`). Their X jobs (mention replies for diagnose me / ask / wire, the fan Mood Index post, the pack post) no longer run in `/api/cron/fan`. Tables and `lib/fan.ts`, `lib/ask.ts`, `lib/wire.ts` are kept; `/api/fan/mood` stays because link cards use it.

## Contents

1. [Where everything lives](#1-where-everything-lives)
2. [The site, page by page](#2-the-site-page-by-page)
3. [The automation (what runs when)](#3-the-automation-what-runs-when)
4. [Posting: X, Instagram, Facebook, video, the desk](#4-posting-x-instagram-facebook-video-the-desk)
5. [Feature details](#5-feature-details)
6. [Data sources](#6-data-sources)
7. [Accounts and sign-in](#7-accounts-and-sign-in)
8. [Email](#8-email)
9. [Search and analytics](#9-search-and-analytics)
10. [Switches and limits (app_settings)](#10-switches-and-limits-app_settings)
11. [Ops and testing](#11-ops-and-testing)
12. [Environment variables](#12-environment-variables)
13. [House rules](#13-house-rules)
14. [Changelog](#14-changelog)

---

## 1. Where everything lives

| What | Where |
|---|---|
| Code | GitHub `ahmeda121291/purpledinos` (`main` deploys automatically, about 2.5 min) |
| Website | Vercel project `purpledinos` (`prj_PuL28XZ6r9dYGfWxGGGd7USasZSb`) |
| Domain | `www.purpledinos.ca` is canonical. `purpledinos.ca` 308-redirects to www. Registrar: Namecheap |
| Database + scheduler | Supabase project `mhphrklhfkvlecaeyaox` (Postgres, pg_cron, pg_net) |
| X account | @PurpleDinosTO (X API, pay-per-use) |
| Instagram | @purpledinosto (`instagram.com/purpledinosto`), posted through the Meta Graph API |
| Facebook | Page "Purple Dinos" (`facebook.com/profile.php?id=61597246920131`; no username yet). Graph API Page id is different and lives in `META_PAGE_ID` |
| Email | Resend, domain `purpledinos.ca`, sender `Purple Dinos <lab@purpledinos.ca>` |
| Analytics | PostHog (project 642204) + Vercel Analytics |
| Search | Google Search Console + Bing Webmaster Tools (sitemap submitted; IndexNow key hosted) |
| AI | Anthropic API (Vibe Check, previews, Fan Diagnosis, Ask the Lab, in-game vibe, take of the day) |
| Video rendering | GitHub Actions workflow **Render videos** (`.github/workflows/render-video.yml`), Remotion project in `video/`. MP4s go to this repo's `videos` release (kept 14 days) |
| Hand-posting desk | **Purple Dinos Desk** artifact on claude.ai (`https://claude.ai/artifact/CGPsNuyLtgx9PzfZMwHsMS`), filled by a scheduled Claude task. See 4.3 |

```
web/        Next.js 15 app (pages, API routes, cron endpoints, image cards)
  app/        routes (pages + /api)
  components/ UI
  lib/        all logic (posting, grading, data, email, auth, game)
video/      Remotion project: the Reels (Final, Raptordle, Quote, stat race and the daily chart Reels), rendered by GitHub Actions
pipeline/   Python jobs for the one-time 1995-to-today history backfill (nba_api)
supabase/   schema migration (core tables); later changes were applied live
```

---

## 2. The site, page by page

**Menu** (`components/NavShell.tsx`, status from `lib/navStatus.ts` via `/api/nav`, cached 30s):
- **Desktop top bar:** Tonight · Schedule · Raptordle · Grades · Stats Lab · Players, a live status chip, search (⌘K or /), and More.
- **Status chip priority:** live score → tip-off countdown → last final within 36h ("grade them") → today's Raptordle solve rate.
- **Phones:** a bottom tab bar (Tonight · Raptordle · Grades · Stats Lab · More). Raptordle shows a dot until played today, then the 🔥 streak (from localStorage `pd_rd_local`).
- **More:** a full-screen sheet (Play / Numbers / Community) with live subtitles on the tiles.
- **Search:** every Raptor since 1995 plus every page.
- The header tucks away on scroll down and returns on scroll up.

| Page | What it does |
|---|---|
| `/` **Tonight** (home) | **The Jumbotron** hero (`components/Jumbotron.tsx`): story-style screens that auto-advance (tap, swipe, hold to pause), ordered by the moment (live / game day / post-game / off day), with inline actions (grade the top performer, first Raptordle guess), a vibe needle, Team Pulse margins, Record Watch, an LED ticker, and a glow tinted by the Vibe score. Below: schedule strip, today row, tabbed game hub (`HomeTabs`), numbers desk, Play with the Lab, Archives, email. Live score from `/api/live` |
| `/schedule` | Full season schedule from ESPN, national TV only, results with links to each game's grades |
| `/stats-lab` | Built around what people come to do, one column top to bottom: **Five things to know** (talking points written from our data after every game, no model involved; each has Copy and a share image at `/api/pulse-card/point?i=0-4`), **Who's hot, who's cold** (each rotation player's last 5 vs season: minutes, points, TS%, Game Score), **Lineups that work** (best and worst duos 100+ min and trios 60+ min, most-used fives), **Next game** (tale of the tape, rest, season series, injury report, milestone watch), **Where they stand** (record, power rank, differential, last 10, next 10, margin chart, East race, power rankings) and **Dig in** (the explorer: This season / History / Make a chart, main tabs plus a More menu; every old `?tab=` link still works). Built in `lib/labDesk.ts` + `components/LabDesk.tsx`. |
| `/players`, `/players/[slug]` | Every Raptor since 1995: career as a Raptor, this season, Lab grade average, game logs, career arcs, share card |
| `/grades`, `/grades/[gameId]` | **Jurassic Park Grades**: fans grade every Raptor after each game; Lab grade beside the fan consensus; clips filed under each player; "did the Lab call it" from the preview |
| `/grades/[gameId]/mine` | A fan's own report card (shareable image) |
| `/raptordle` | **Raptordle**, the daily guessing game (see 5.1) |
| `/play` | **Lab vs You**: three calls per game, a season leaderboard (sign in with X or email) |
| `/preview`, `/preview/[date]` | Game previews: fact sheet, the one number, the Lab's three graded calls, shareable 4:5 cards |
| `/feed` | Raptors Twitter: 19 beat/team accounts, follows the schedule (live, post-game, game day, off day) |
| `/pods` | Raptors podcast directory (submit a feed; Raptors episodes only) |
| `/email` | The daily email: signup and a sample issue (`components/SampleIssue.tsx`) |
| `/c/[type]`, `/v` | Public share pages for post cards and Chart Studio images |
| `/cards`, `/cards/queue` | Private: every card type and the post queue (preview) |
| `/cards/social` | Private: Instagram/Facebook gallery (previews, sent posts, failures) and the latest rendered Reels, including Quote Reels |
| `/privacy` | Privacy policy (linked in the footer). Also the Meta app's privacy URL; `/privacy#delete` is its data deletion URL |
| ~~`/cards/engage`~~ | Retired Dec 5, 2026 (PR #19). Replies and quote posts for @PurpleDinosTO now live in the **Purple Dinos Desk** artifact (see 4.3). `engage_drafts` and `engage_log` tables are kept (read-only history) |

**Image endpoints** (1200x675 unless noted, built with `next/og`): `/api/card/[type]` (post cards), `/api/pulse-card/[kind]` (Team Pulse), `/api/grades/card/[gameId]` (report cards), `/api/ingame/[kind]/[id]` (halftime, end-of-3rd), `/api/preview-card/...`, `/api/viz` (charts/tables), `/api/raptordle/og`. Add `?dl=1` to download where supported.

---

## 3. The automation (what runs when)

All jobs are Supabase **pg_cron** calls (via pg_net) to token-protected routes, except the nightly Vercel cron.

| Job | Schedule | Route | Runs |
|---|---|---|---|
| purpledinos-fan | every 2 min | `/api/cron/fan` | **In-game posts** (halftime, end-of-3rd) first, then Vibe Check, pods refresh, reply-to-grade, weekly email, game-night grades email |
| purpledinos-feed | every 5 min | `/api/cron/feed` | Fast post-game sync from ESPN, then the feed, highlights and the voices lane (hourly, every 30 min after games) |
| purpledinos-poster | every 15 min | `/api/cron/posts` | The X posting engine (section 4) |
| purpledinos-preview | :07 :22 :37 :52 | `/api/cron/preview` | Game previews and grading the Lab's calls |
| purpledinos-heal | hourly :30 | `heal_jobs()` | Re-runs the nightly job if it hasn't succeeded in 26 hours. After 3 failed runs in 24 hours the route skips heal calls (add `&force=1` to override) and only the daily cron retries |
| Render videos (GitHub Actions) | every 10 min | `/api/social/videos/queue` | Renders queued Reels and uploads them to the `videos` release; exits in seconds when nothing is queued |
| Desk refresh (Claude scheduled task) | 8:47 AM, 4:47 PM, 10:47 PM Toronto | reads Supabase | Fills the Purple Dinos Desk (4.3). Posts nothing |
| Vercel cron | 10:30 UTC daily | `/api/cron/social-stats` | Social snapshot for the stats hub: followers per account (X, IG, FB) into `social_stats`, views/likes per post from the last 3 days into `social_post_stats` (`lib/socialStats.ts`). Read only. X reads logged to `x_usage` as `social_stats` (~$0.10/day) |
| Vercel cron | 9:00 UTC daily | `/api/cron/nightly` | Full NBA ingest (box scores, play-by-play, lineups, tracking) through the residential proxy |

**After every game** (the moment ESPN shows a final): the game is filed, the box score is filled, the record updates, these pages refresh (`/`, `/grades`, `/stats-lab`, `/players`, `/preview`, `/schedule`, `/play`), and Bing gets an IndexNow ping.

---

## 4. Posting: X, Instagram, Facebook, video, the desk

**Live.** The posting engine is `lib/poster.ts`; spacing rules are `lib/cadence.ts`.

### Spacing rules
- 90 minutes between our own posts; max **3 a day**, **5 on game days** (Dec 2026 cadence).
- The Final, halftime and end-of-3rd posts skip the spacing line. Grades Are Open needs 45 minutes of air.
- Reposts: max 2 a day, 45 min apart, not within 30 min of our own post.
- **Links:** X charges $0.20 for a post with a URL vs $0.015 without, so links go in a reply. One shared link a day; Game Day and the daily Raptordle post each get their own.
- **Budget:** `x_budget_month` (currently $50). Over 80% means no link replies; over 100% means game posts only. Fan Diagnosis and Vibe Check reads are tracked separately.

### What posts, when (Toronto time)
**Dec 2026 cadence (approved):** normal day = Raptordle 9:00, Vibe Check 10:30, one evening post from 19:00 (weekly series, else Record Watch, else On This Day). Game day = Raptordle, Game Day, Halftime, Final, Grades Are Open. Day after a game = Raptordle, Jurassic Park Grades at noon, The Company if rare. Dropped from X: 6ix Pack post (`pack_post_mode=on` restores it), end-of-3rd Vibe Check, Vibe Check on game days and the day after. The table below is the full menu; the rules above decide which run.

| Post | When | Link reply |
|---|---|---|
| **Raptordle** | Daily from 9:00: today's number, yesterday's answer, % solved, shout-outs (opted-in only) | /raptordle (own allowance) |
| Vibe Check | From 10:30 (morning read); re-read ~40 min after every Final | |
| Game Day | max(10:00, tip minus 6h), with the preview card | /preview (own allowance) |
| **Halftime** | Within ~3 min of halftime: score, top 3 first-half Lab grades, on-pace line, the stat deciding it, #WeTheNorth | |
| **End-of-3rd Vibe Check** | End of Q3: mood score from fan posts since tip-off, plain one-liner, #WeTheNorth | |
| Final | ~15 min after the buzzer, #WeTheNorth | |
| Grades Are Open | 45 min to 6 h after the Final (invites replies with grades) | /grades |
| Jurassic Park Grades | Noon the day after a game | /grades/{game} |
| The Company | Morning after a game, only when someone did something rare | |
| Record Watch | From 14:00 when someone is within reach of a franchise mark | player page |
| Weekly series | Mon 401 Report · Tue Time Machine + poll · Wed Lineup Lab · Thu Then vs Now / Growth Chart · Fri Same Age, Same Jersey · Sat Trivia poll · Sun Trivia answer | some |
| **Raptordle weekly leaders** | Mondays from noon (only once 3+ players are ranked) | /raptordle |
| 6ix Pack | 15:00-20:00, non-game days | |
| On This Day | Evenings from 19:00, non-game days | |
| Highlights / reposts | Official clips (reposts; X blocks automated quotes) | |

**Replies:** the bot only replies to people who mention or reply to us (X rules). Since Dec 10 2026 that is only **reply-to-grade** (reply to a grades post with grades and the Lab replies with your report card; cap `grade_replies_cap`, default 40).

### 4.1 Instagram and Facebook (built Dec 5, 2026; live since Dec 5)
- Code: `web/lib/meta/` (`build.ts` what each post says, `render.tsx` the images, `graph.ts` the Meta Graph API, `run.ts` when things post). Runs inside the 15-minute poster cron, after X; a crash there never stops the X run.
- **Switch:** `app_settings.meta_mode` = `off` (default), `preview` (builds posts into `social_posts` without sending) or `live` (sends, but only when the three Meta env vars are set; otherwise it acts like preview).
- **Instagram and Facebook can share a video** (Dec 6: the daily chart Reel goes to both, different captions and times); image posts are still different per platform. Instagram feed (1080x1350 JPEGs, no links in captions, "link in bio"): Raptordle 9:00 (today's teaser + yesterday's answer; solve rate only from 10 players), chart Reel 15:00 daily (4.2), post-game carousel ~60 min after our X Final (score, top 3 Lab grades with vs-his-normal, what decided it + team stats), Sunday stat of the week 15:00, career-high milestone the day after from 15:00. Instagram Stories (1080x1920, no link stickers through the API): Raptordle 9:00, game-day matchup 2 h before tip, final score ~20 min after the Final, top grade the next morning from 10:00. Facebook (1200x630 photo posts with a tagged link, `utm_source=facebook`): game-day preview + preview link (from max(noon, tip minus 5 h)), recap + game page link ~45 min after the Final, chart Reel 13:00 daily (4.2), take of the day 17:00 on off days only (no game today or yesterday), Monday week ahead 10:00, Wednesday Raptordle 12:00. Reposting other accounts on Instagram isn't possible through the API, and isn't done.
- **Take of the day** (`lib/meta/take.ts`): one opinion a day backed by one number, written once by Claude (`fan_model`) in two versions (IG with a question, FB longer with a link). A sourced trade report from one of our tracked writers (last 36 h, credited by name, never embellished) takes the slot when there is one; otherwise even days are the Vibe Index, odd days a hot stat (last five games vs season). Any number not in the facts sends it to a plain template instead.
- **Cadence per platform:** feed posts one per run, at most 3 planned posts a Toronto day, 90 minutes apart; post-game posts skip the cap (30 minutes of air). Stories have their own track with no cap.
- **Images:** `/api/social/img/{post id}/{slide}` renders from the data saved with the post, so picture and caption always match. Samples: `/api/social/sample/{kind}/{slide}`; private gallery `/cards/social`.
- **Failures:** 3 attempts per post. A token or permission error emails the team inbox right away; anything else after the third failure (`notify`, kind `meta`).
- **Ops:** `/api/admin/social?token=…&check=1` (token reaches the Page and Instagram? posts nothing), `&build=1` (today's captions, saves nothing), `&run=1` (one run, like the cron).
- Table `social_posts` (migration `supabase/migrations/20261205_social_posts.sql`, server-only).
- **Setup (done Dec 5):** Meta Business portfolio, app "Purple Dinos Poster" (Live mode), system user `purpledinos-bot`; token and ids in Vercel env (`META_ACCESS_TOKEN`, `META_PAGE_ID`, `META_IG_USER_ID`). The app's privacy policy URL is `/privacy` and its data deletion URL is `/privacy#delete`. `meta_mode` went `live` Dec 5 11:10 Toronto.
- **Engagement posts** (`lib/meta/engage.ts`, built Dec 6, switch `engage_mode` = `off` (default) / `live`): Instagram polls through the Graph API caption add-on (`poll_attachment`, feed posts only, 2-4 options, open 3 days; if Instagram rejects the poll the post goes out without it) on the take of the day (Agree / Disagree) and the post-game carousel (player of the game, top 3 grades), plus two new Instagram posts: a game-day poll 3 h before tip (who leads in scoring, top 4 scorers of the last 5 games) and an off-day "Better Raptor?" poll Mon-Sat 18:00 (14 fixed pairs, career numbers read from the database). Facebook Pages can't post polls through the API, so the preview, recap and take get a real question above the link (the take's question is written with the take, number-checked, no "comment/like/share" bait), plus a weekly fan question with no link, Friday 19:00 (Saturday if Friday is a game day). Instagram hashtags go from `#Raptors #WeTheNorth #NBA` to `#Raptors #WeTheNorth` plus the player's tag on single-player posts; Facebook stays without hashtags. All inside the existing 3-a-day cap. `/cards/social` shows the engagement versions (marked New / Changed).
- **Launch burst** (`lib/meta/launch.ts`): extra history posts on top of the regular cadence, 9 AM-10 PM Toronto, while `app_settings.meta_launch_until` is today or later (set to 2026-12-07 for the Dec 5-7 launch). Caps per day: Instagram 7/3/3, Facebook 4/4/3 (plus a daily On This Day), Stories 2. Uses the SQL function `social_leaders`. Clear the setting to stop it early.

### 4.2 Video Reels (built Dec 5, 2026; live since Dec 5)
- **What:** vertical Reels (1080x1920, 30 fps, silent audio track) made from our own data with Remotion (`video/src/`). Four kinds:
  - **Final Reel** (15 s): final score, top 3 Lab grades, what decided it.
  - **Raptordle Reel** (11 s): one way to solve yesterday's puzzle, then today's is live. Never today's answer.
  - **Stat race** (20 s): all-time franchise leaders, season by season since 1995 (SQL `video_race()`).
  - **Quote Reel** (10-18 s): one postgame quote from the head coach or a current Raptor, word for word as a tracked beat writer posted it, credited to the speaker and the writer by name (no @), next to the box score number behind it. Text only. Renders 8:30-10:30 the morning after a game; no qualifying quote = no Reel that day (`lib/video/quote.ts`, `quoteParse.ts`).
- **Pipeline:** `lib/video/jobs.ts` queues jobs in `social_videos` (migration `20261205c_social_videos.sql`): Raptordle Reel after 00:30, Final Reel once grades exist, stat race Wed-Sun, Quote Reel the morning after. The **Render videos** workflow polls `/api/social/videos/queue` every 10 min, renders, uploads to the `videos` release. Meta pulls the MP4 from our own domain at `/api/social/video/[file]`; X uploads it in chunks. Images remain the fallback when a video isn't ready.
- **Where they post:** Instagram Reels (two-step; trial reels off by default, `ig_trial_reels`, and a refused trial reel goes out as a normal Reel), Facebook Page Reels, X video. Video replaces the 9:00 Raptordle image on X and Instagram (falls back to the image at 10:00), X's noon Grades post carries the Final Reel, X's Thursday evening slot gets the stat race, Instagram's Sunday 15:00 stat card becomes the race (image fallback at 16:00). Final Reel is the extra game-night post on Instagram and Facebook (~30 min after the carousel). Quote Reel posts at 11:00 the morning after, Instagram and Facebook only, counting toward the daily cap.
- **Switches:** `video_mode` (`off` / `preview` = render only / `live` = render and post; live since Dec 5 ~2 PM Toronto) and `quote_reel` (`off` / `preview` / `live`; posting also needs `video_mode = live`). Both are `live`.
- **Rule:** never put NBA, team or broadcast footage, player photos, or AI video or voices of real people in a Reel.

### 4.2.1 Chart Reels (built Dec 6, 2026)
- **Why:** the first stat race on Instagram (Sunday Dec 6) drew ~120 views in its first 90 minutes while static posts sat at 2-9. So every day now gets one animated chart.
- **The week** (`web/lib/video/charts.ts`, compositions in `video/src/Charts.tsx` and `Race.tsx`):

| Day | Format | What it shows |
|---|---|---|
| Mon | Leader race (`race`) | Franchise leaders season by season, a different stat from Sunday's |
| Tue | Record Watch (`pace`) | A current Raptor's running total game by game vs the man right above him, with "through N games" pace |
| Wed | Duel (`duel`) | Two Raptors' careers, 7 per-game numbers, the better one lit gold (14 fixed pairs from `engage.ts`) |
| Thu | Countdown (`countdown`) | Top 5 for one stat, #5 to #1, one entry per player (best seasons, best games, TS%, PER, stocks, assist rate, 30-pt games, threes, TS vs league) |
| Fri | Trend (`trend`) | The 7-man rotation, season vs last 10 games (TS%, Game Score, usage, +/-, 3PA rate); skipped to the next stat if nobody moved |
| Sat | Count-up (`countup`) | One franchise number ticking up, then the top 5 (30-pt games, double-doubles, wins, 20-10s, FTs, 10-assist games, offensive boards, +/-, 40-pt games) |
| Sun | Weekly stat race (`race`) | Unchanged |

- **Rotations** move weekly (week number since 1970), so a format doesn't show the same stat two weeks running. Data: SQL functions `video_totals`, `video_series`, `video_career`, `video_countdown`, `video_countup`, `video_trend` (migration `20261206_chart_reels.sql`).
- **Queue:** `chart:<date>` from 00:30 Mon-Sat; Sunday uses `race:<week>` (queued from Saturday). One render serves all three platforms.
- **Posting:** Instagram 15:00 daily (key `ig:chart:<date>`, Sunday keeps `ig:statweek:<date>` and its 16:00 image fallback), Facebook 13:00 daily (`fb:chart:<date>`, Sunday `fb:reel:race:<date>`), X Tuesday, Thursday and Sunday from 19:00 on non-game days (`chart:x:<date>`, post type `chart`, one link reply to the Stats Lab when the daily link is free). On X the chart goes first in the evening, so on quiet days it takes the slot from the weekly series and On This Day. The Sunday trivia reveal (a reply) only needs 45 minutes of air and never counts against the cap.
- **Retired Dec 6:** Instagram's daily take of the day and the static "Better Raptor?" poll (the Duel replaces it). X's Thursday race slot moved into the chart slot. Facebook's take of the day runs on off days only.
- **Failed Reels:** when a Reel fails 3 times and the image goes instead, the row keeps the Reel's last error (`Reel failed 3x, image posted instead...`). Dec 6's Instagram Raptordle Reel failed this way; the error wasn't kept then.

### 4.3 Hand-posted replies and quote posts: the Purple Dinos Desk
- **Automated vs by hand.** Automated = our own posts built from our own data (everything in 4, 4.1 and 4.2, including all four Reels). By hand = anything that replies to or quotes someone else's post. The bot never replies to or quotes accounts that didn't mention us.
- **The desk** is a claude.ai artifact (`https://claude.ai/artifact/CGPsNuyLtgx9PzfZMwHsMS`), not a site page. It replaced `/cards/engage` on Dec 5. Tabs: **X** (ranked moves for the current window with drafted replies/quote lines and X intent links, plus an "After the game" list), **Instagram** (Story text and lines with steps), **Facebook** (caption, link and steps), **Receipts**, **Log**. Caps are shown and warned on; drafts are linted. Intent links only: a person presses post on X, logged in as @PurpleDinosTO.
- **What it ranks:** presser clips (a writer's post with video of the coach or a player talking) come first, as quote posts. Then team, league and media posts from `feed_posts` (writers lane) and `highlights`, and a gold **Take of the night** from the voices lane.
- **Voices lane** (`lib/voices.ts`, migration `20261205d_voices.sql`): 17 national and Canadian hosts, analysts and shows (`feed_accounts` lane `voices`) read into `voice_posts`, at most `voices_reads` (20) reads a day, about $3 a month, paused at 60% of the X budget. Never shown on `/feed`, never reposted by the bot.
- **Refresh:** a scheduled Claude task at 8:47 AM, 4:47 PM and 10:47 PM Toronto (plus a manual "Find new posts" button on the desk). It reads Supabase only and spends no X credits.
- **Caps:** game day 8 replies + 2 quote posts; morning after 3 + 2; off day 3 + 2 (Dec 5: 2 quote posts every day, there's always a presser to quote). Max 2 per account on game days, 1 otherwise. No links in replies.
- **Instagram and Facebook by hand:** native share only (Share to Story, Facebook Share, or a screenshot with a link sticker / a Facebook link post when the clip only lives on X). **Never download and re-upload someone else's clip.**

---

## 5. Feature details

### 5.1 Raptordle (launched Dec 1, 2026)
- One mystery Raptor a day, **8 guesses**, puzzle changes at midnight Toronto time. Puzzle #0 (Nov 30) was the soft launch.
- **Clues are stats only, as a Raptor, regular season:** Debut year, Seasons, Games, PPG, RPG, APG. Green = exact, gold = close (Debut 2 yrs, Seasons 1, Games 40, PPG 2, RPG 1.5, APG 1), arrows point toward the answer. Position/jersey/college aren't available for older players.
- **Answer pool:** 95 players with 82+ Raptors games (tiered so the start of the week is easier). **Guessable:** all 312 Raptors since 1995. A full year is pre-scheduled in `raptordle_days`.
- **Anti-cheat:** the answer never leaves the server; every guess is checked by `/api/raptordle/guess`; one board per player per day; the puzzle and play tables have no public access.
- **Accounts are optional.** Anyone can play (anonymous id cookie `pd_rd`; streak kept in the browser). Sign-in is offered *after* playing, with X or an email link; today's board carries over.
- **Scoring:** solve in N guesses = 9 - N points (1 guess = 8, 8 guesses = 1), miss = 0. **Weekly** (Mon-Sun) and **season** boards; ties go to fewer average guesses, then earliest solve. Streaks for signed-in players.
- **Shout-outs:** X players opt in with "Tag me on X when I make the leaderboard" (`members.tag_ok`). Only opted-in players are ever tagged (daily post: fastest solvers; Monday: top 3).
- Code: `lib/raptordle.ts`, `components/Raptordle.tsx`, `app/raptordle`, `app/api/raptordle/*`. Tables: `raptordle_players`, `raptordle_days`, `raptordle_plays`. Functions: `raptordle_board`, `raptordle_me`, `raptordle_streak` (server-only).

### 5.2 The Lab grade (per-minute, role-adjusted)
- Fair to role players: a 12-minute bench guy who nails his role can earn an A.
- **Score** = Game Score per 36 + 0.5 x points added above league-average shooting per 36 (TS%, 1.14 x shot attempts), then pulled toward 11 by `minutes / (minutes + 10)` so short stints count less.
- **Letters** (curved on ~2,500 Raptors games since 2023): A+ ≥ 25.0 (top 5%), A ≥ 20.2, B+ ≥ 16.2, B ≥ 12.1, C+ ≥ 8.3, C ≥ 5.1, D ≥ 1.3, F below. Under 8 minutes = INC.
- **v3 (games from 2026-12-03):** single-game plus-minus no longer counts (it mostly tracks teammates and the result), and the cutoffs above were re-curved without it. Earlier games keep their v2 grade exactly (v2 added 0.1 x plus-minus per 36, capped at ±30, with cutoffs 25.5 / 20.5 / 16.5 / 12 / 8 / 4.5 / 0.5).
- SQL: `lab_score3` / `lab_letter3` (date-aware wrappers over `lab_score2` / `lab_letter2`), used by `game_grades2`, `player_fan_grades2`, `player_career2` and `v_player_games_adv`. The app calls the `*2` functions through `lib/gradesRpc.ts`, falling back to the v2 functions if they are missing. TypeScript: `lib/labGrade.ts` (live halftime grades).
- **Vs his normal:** each game page shows, under every name, the night against his season averages, and flags a top-3 game of his Raptors career (by Game Score) or his best of the season. Context beside the letter, never inside it.
- **Game context** in the recap: regulars who sat (20+ mpg, in a quarter of games so far) and back-to-backs.
- **Fan consensus** stays hidden until 5 fans have graded a player.

### 5.3 In-game posts
- `lib/ingame.ts`, run every 2 min from the fan cron. Only talks to ESPN while a Raptors game could be live (tip minus 5 min to tip plus 4 h).
- Halftime: detected by ESPN `STATUS_HALFTIME` (fallback: first 2 min of Q3). End of 3rd: `STATUS_END_PERIOD` in Q3 (fallback: first 3 min of Q4).
- Each post is claimed once by its dedupe key (`half:{event}`, `q3vibe:{event}`). Kill switch: `ingame_mode`. Model: `ingame_model` (default claude-sonnet-5-5).

### 5.4 Vibe Check
- Daily fan-mood score 0-100 from ~60 of the most-engaged Raptors posts plus beat writers, in a plain-spoken voice (no slang). Morning read at 10:30 (last 24 h) and a post-game read ~40 min after the Final; the delta vs this morning or yesterday is shown.
- Sentences with numbers that aren't in the source material get dropped. `lib/vibes.ts`; kill switch `vibe_mode`; model `fan_model`.

### 5.5 Team Pulse
- `lib/teamPulse.ts` + `components/TeamPulse.tsx`. League table from ESPN standings (refresh every 10 min); power score = point diff + 12 x (last-10 win% minus season win%).
- Eight cards, each shareable and downloadable at `/api/pulse-card/{overview|trends|margins|power|ranks|east|splits|ahead}`.

### 5.6 Grades loop
- Grades open after the Final; fans grade on the site or by **replying to the grades post on X**; the game-night email (8:30 the next morning) sends subscribers the link; the noon post shows Lab vs fans and links to grade.
- Fan report cards: `/grades/{game}/mine?v=...` with an image at `/api/grades/card/{game}`.

### 5.7 Everything else
- **Previews** (`lib/preview.ts`): fact sheet from our DB + ESPN, Claude-written with number checks, three calls graded after the game.
- **Fan Diagnosis** (`lib/fan.ts`): 24 archetypes, mention-driven, capped daily (`fan_daily_cap`) and monthly (`fan_budget_month`).
- **Ask the Lab** (`lib/ask.ts`): lookups default to the regular season; `ask_daily_cap`.
- **Lab vs You** (`lib/play.ts`): three calls per game; `fan_picks`, `v_play_board`.
- **The Wire** (`lib/wire.ts`), **Pods** (`lib/pods.ts`), **6ix Pack** (`lib/pack.tsx`, `lib/packPost.ts`), **Highlights** (`lib/highlights.ts`, `lib/clips.ts`), **The Company** (`lib/company.ts`), **Record Watch**, **On This Day**, **Feed** (`lib/feed.ts`).

---

## 6. Data sources

- **stats.nba.com** via a residential proxy (`NBA_PROXY_URL`) for the nightly ingest. It often blocks for days; the NBA CDN returns 403.
- **ESPN** (no proxy) is the fallback and the fast path: schedule, finals, box scores (`lib/espn.ts`, `lib/sync.ts`), standings, injuries, live game state.
- **Stand-in game ids:** when ESPN files a game first it gets id `E{espnEventId}`. The nightly ingest swaps in the official id with `adopt_game_id(old, new)` (foreign keys cascade). The old id is saved in `game_id_alias`, so `/grades/E...` links **redirect** to the new address.
- **X API**: feed reads (writers lane), voices lane reads, vibe samples, mentions, posting.
- **Meta Graph API**: Instagram and Facebook posting only (no reads of other accounts).
- History since 1995-96 came from the one-time `pipeline/` backfill.

---

## 7. Accounts and sign-in

- **Sign in with X** (OAuth 2.0 + PKCE, read-only scopes `users.read tweet.read`). The callback is registered at `https://purpledinos.ca/api/auth/x/callback`; the domain redirect sends it to www before the app runs, so cookies line up.
- **Email sign-in** (no password): `/api/auth/email/start` sends a link that works for 30 minutes (deliberately not single-use, because email scanners click links). Email members get id `e:<sha256 prefix>`; their email is never shown, only the display name they pick (filtered for profanity and impersonation).
- Sessions live in `sessions`; the cookie `pd_session` holds a random id. `members.kind` is `x` or `email`. Admins: `admin_handles`.

---

## 8. Email

- **Resend**, from `lab@purpledinos.ca`. Contact and replies: ahmed@purpledinos.ca.
- **Game-night grades email:** the morning after each game (from 8:30), the Lab's top 3 + "Grade the Raptors" button. Once per game (`grades_email_for`).
- **The Week in Purple:** Mondays from 9:00. Last week's results, vibe, this week's games, pods, **Raptordle leaders**.
- Double opt-in; one-click unsubscribe (headers); separate "stop game-night" and "unsubscribe from everything" links.
- **Signup boxes** all sell the daily email (9 AM) through one form, `components/EmailSignup.tsx`. `components/DailyAsk.tsx` puts it where someone just got something: home under "Today in the Raptors" (`home`), the finish screens of the three games (`raptordle`, `hl`, `champs`), under the grades (`game_page`, `grades`). `/email` is `email-page`; every other page has the footer box (`footer`), which hides itself when the page already asks. PostHog: `email_ask_seen` and `email_signup`, both with `source`. People known to be on the list aren't asked again (`pd_daily` in the browser).

---

## 9. Search and analytics

- **Canonical host is www** everywhere (metadata base, sitemap, robots, share links). `robots.txt` allows `/api/grades/card/` so X can fetch report card images.
- **Sitemap** `/sitemap.xml` (~435 URLs: pages, players, previews, game grades). Submitted to Google and Bing.
- **IndexNow:** key file `/8229ac5ff936419daa8a4790a5227101.txt`; `lib/indexnow.ts` pings new game pages after each final.
- Structured data (JSON-LD), `llms.txt`, Organization `sameAs` listing X, Instagram and Facebook (from `web/lib/socials.ts`), per-page titles like "Raptors 118-105 vs Nuggets · Jurassic Park Grades".
- **PostHog** (loaded after paint, production only, proxied at `/ingest`). Events include `raptordle_*`, hero events, and menu events `nav_chip`, `nav_search_open`, `nav_search_go`, `nav_sheet_open`, `nav_sheet_go`, `tabbar`.
- **UTM conventions:** our X link replies `utm_source=x&utm_medium=social&utm_campaign=<post type>`; fan share buttons `utm_source=x|native&utm_medium=share&utm_campaign=<card>`; emails `utm_source=email`.
- Baseline (Nov 27-30): ~90 visitors, mostly direct; X posts reach 2-72 views each. Reach, not links, is the bottleneck.

---

## 10. Switches and limits (app_settings)

| Key | Meaning |
|---|---|
| `posting_mode` | `live` posts to X; anything else = preview only |
| `ingame_mode` | halftime / end-of-3rd posts (`live` default) |
| `vibe_mode`, `fan_mode`, `ask_mode`, `wire_mode`, `weekly_mode`, `company_mode` | per-feature kill switches |
| `meta_mode` | Instagram + Facebook: `off` (default), `preview`, `live` |
| `video_mode` | Reels: `off`, `preview` (queue + render only), `live` (also post) |
| `engage_mode` | Engagement posts (IG polls, FB questions, hashtag trim): `off` (default), `live` |
| `quote_reel` | Quote Reel: `off`, `preview` (render only, shows in `/cards/social`), `live` (posts 11 AM IG + FB; needs `video_mode = live`) |
| `ig_trial_reels` | Instagram Reels go out as trial reels (`off` default; Instagram requires a minimum follower count, and a refused trial reel posts as a normal Reel) |
| `voices_reads` | Voices lane X reads per day (20) |
| `meta_launch_until` | Launch burst: extra history posts 9 AM-10 PM Toronto through this date (YYYY-MM-DD), for up to 3 days; empty = off. `/api/admin/social?launch=1` saves the whole burst as previews. |
| `x_budget_month` | X posting budget in USD (50) |
| `fan_budget_month`, `fan_daily_cap` | Fan Diagnosis limits (seeding was removed Dec 2026; `fan_seed_*` keys are unused) |
| `ask_daily_cap`, `wire_daily_cap`, `grade_replies_cap` | daily caps |
| `feed_daily_reads`, `feed_reposts_per_day` | feed limits |
| `fan_model`, `ingame_model` | which Claude model writes |
| `admin_handles` | who can use admin pages |
| `x_user_id` | our X account id |

Settings are read with `setting(db, key, default)` and written with `setSetting` (`lib/feed.ts`).

---

## 11. Ops and testing

All admin routes need `?token=` (the job token; never put it in emails or public links).

| Route | Use |
|---|---|
| `/api/admin/xstats?n=60` | Views/likes for our recent posts (~$0.005 per post read) |
| `/api/admin/ingame?event=<espnId>&date=YYYYMMDD` | Builds both in-game cards for a past game (never posts) |
| `/api/admin/weekly` | Preview the weekly email |
| `/api/admin/probe`, `/api/admin/nbaping` | Data source diagnostics |
| `/api/admin/history`, `/api/admin/fan` | Feature ops |
| `/cards`, `/cards/queue` | Every card and the post queue |
| `/api/admin/social?check=1` / `&build=1` / `&run=1` / `&launch=1` | Instagram + Facebook: token check, today's captions, one run, save the launch burst (4.1) |
| GitHub Actions → Render videos → Run workflow | Renders sample Reels by hand as a 7-day run artifact (nothing uploaded or posted) |

Testing production from SQL: `select net.http_get('https://www.purpledinos.ca/...')`, then read `net._http_response`. Job history is in `job_runs`; X costs in `x_posts.cost` and `x_usage`; Claude API costs in `ai_usage` (one row per call, `lib/aiUsage.ts`).

---

## 12. Environment variables

Names only; values live in Vercel (never in code, chat or email).

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_SECRET_KEY`, `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_TOKEN_SECRET`, `X_CLIENT_ID`, `X_CLIENT_SECRET`, `ANTHROPIC_API_KEY`, `RESEND_API_KEY`, `RESEND_FROM`, `NBA_PROXY_URL`, `CRON_SECRET`, `SITE_ORIGIN`, `META_ACCESS_TOKEN`, `META_PAGE_ID`, `META_IG_USER_ID` (Instagram + Facebook; optional `META_GRAPH_VERSION`, default v25.0)

---

## 13. House rules

- Secrets only in Vercel env vars. Never in chat, code, emails or links.
- Ahmed's personal X (@ahmedawad) gets zero automation: nothing posts, replies or likes from or as it. Amended 2026-12-16: it is a regular account in the writers lane (feed_accounts), so its Raptors posts show on /feed with everyone else's and get the same treatment as any writer.
- No unsolicited automated replies or mentions on X: the bot replies only to people who mention or reply to us; tag only people who opted in.
- Hand-posted engagement (amended 2026-12-02): a person may reply to or quote-post public posts from the team, the league, media and large public accounts (10k+), by hand, within the Purple Dinos Desk caps (game day 8 replies + 2 quotes, morning after 3 + 2, off day 3 + 2; max 2 per account on game days, 1 otherwise; caps raised Dec 5). No links, no @tags of people not in the conversation, no replies to small personal accounts that haven't engaged with us. The bot never does this.
- Automated = our own posts from our own data. By hand = any reply to or quote of someone else's post.
- Never download and re-upload NBA, team, broadcast or creators' clips or player photos. No AI video or voices of real people. Videos are silent.
- No Reddit promotion (r/torontoraptors bans AI-made sites).
- Plain, honest voice: no slang, no hype. Facts with numbers must come from our data (number checks drop anything else).
- Money and affiliates: deferred.

---

## 14. Changelog

**Dec 17, 2026** (Higher or Lower ramp + badges, live)
- Higher or Lower engine v2 (daily runs from Dec 18, and new free play): every round is ~2% harder (`ease = 0.98^n`, no cap). The gap between numbers shrinks, surprise rounds rise from 20% to ~60%, advanced stats and counts come up more, and the fame pull fades so deep runs reach role players. v1 stays exact for Dec 17's daily and old codes (`versionOf`, codes `seed~streak[~2]`).
- Streak badges in all three games (`lib/badges.ts`, `components/Badges.tsx`). Same seven names everywhere, a walk through Raptors history: Hatchling, 905 Call-Up, Jurassic Park, Purple Era, We The North, Four Bounces, Larry O'B. Higher or Lower best streak 5/10/15/25/40/60/100; Raptordle daily streak 3/7/14/30/60/100/200; Champs daily titles 1/2/3/5/10/20/40. Earned for good, kept in the browser (`pd_badges`), shown on results with the next target, in share text, and as a shelf on the Higher or Lower and Champs intros.

**Dec 17, 2026** (Raptors Higher or Lower, live; daily #1 = Dec 17)
- New game at `/higher-lower`: two Raptors player-seasons, one hidden stat, tap who's higher (or lower when the round says so). One miss ends the run. Daily run (same rounds for everyone, seeded by Toronto date, first run counts) plus endless free play and friend links (`?s=<seed>`).
- 12 stats: points, rebounds, assists, steals, blocks, threes made (per game); 30-point games, double-doubles (season); plus-minus per game, PER, true shooting %, usage rate. No win shares or BPM in our data. Rounds 1-3 use points/rebounds/assists/threes; later rounds get closer, ~25% ask "lower", ~35% are same-season teammates, and up to half are "surprise" rounds where the smaller role has the bigger number.
- Engine: `lib/hl/engine.ts` (pure, browser + server). Pool: `lib/hl/pool.json`, static snapshot of `v_player_seasons` (20+ games, 15+ mpg, 1995-96 to 2025-26). Players weighted by season and career Raptors minutes so known names come up most.
- Results: `/higher-lower/r/[code]` (code = `seed~streak`, rebuilt without DB) + image `/api/hl/og/[code]`. Daily runs saved to `hl_runs` (once per browser per day) via `/api/hl/run`; `/api/hl/stats` gives best, average and a streak histogram (used for "better than X%" and "X% of fans got this one").
- Game switch is now three-way (`components/GameSwitch.tsx`): Raptordle · '19 Champs · Higher or Lower. Play tab still opens Raptordle. Champs result links to Higher or Lower; Higher or Lower result links to Raptordle. In the More sheet, search and sitemap.

**Dec 17, 2026** (Beat the '19 Champs, on preview)
- New game at `/champs`: spin five Raptors seasons (1995-96 to 2025-26, 2018-19 left out), draft one player per spot (guard, guard, wing, forward, big), play the 2019 champs in a best-of-seven. One re-spin. Daily wheel (same for everyone, seeded by Toronto date) plus unlimited free play.
- Engine: `lib/champs/engine.ts` (pure, runs in browser and server). Pool: `lib/champs/pool.json`, a static snapshot of `v_player_seasons` (20+ games, 15+ mpg). Rating = Game Score per 36, pace- and league-TS-adjusted, small credit for team win%, shrunk for small samples. Team = sum + star bonus − fit penalties (no playmaker, no size, usage over 118, out of position −3). Champs use the same formula (82.5). Tuned so perfect picks win ~48% and casual picks ~12%.
- Results: `/champs/r/[code]` (rebuilt from the code, no DB) with share image `/api/champs/og/[code]`. Runs saved to `champs_runs` via `/api/champs/run` (series re-played server-side; daily counts once per browser); `/api/champs/stats` gives today's beat % and pick %.
- Placement: Play tab still opens Raptordle; a Raptordle / Beat the '19 Champs switch sits at the top of both games, Raptordle's result links to it, and it's in the More sheet and search.

**Dec 6, 2026** (chart Reels)
- **Daily chart Reel** on Instagram (15:00) and Facebook (13:00), and on X Tue/Thu/Sun evenings: Mon leader race, Tue Record Watch, Wed Duel, Thu Countdown, Fri Trend, Sat Count-up, Sun stat race (4.2.1). Five new compositions, six new SQL functions.
- Cut: Instagram take of the day, Instagram static This or That poll; Facebook take of the day to off days only. Instagram and Facebook may now share a video.

**Dec 5, 2026** (Instagram, Facebook, video, desk)
- **Instagram + Facebook auto-posting** (PRs #13, #15, #16): Meta Business portfolio, app "Purple Dinos Poster", system user `purpledinos-bot`, token and ids in Vercel env. Different content per platform (4.1). `meta_mode` live 11:10 AM Toronto. 72-hour **launch burst** of history posts through Dec 7 (`meta_launch_until`). "At the Magic" wording fix for On This Day posts.
- **`/privacy`** page (PR #14), linked in the footer; used as the Meta app's privacy and data deletion URLs.
- **`/cards/engage` retired** (PR #19): replies and quote posts moved to the **Purple Dinos Desk** artifact with X, Instagram and Facebook tabs, refreshed 3 times a day (4.3). Quote post caps raised to 2 every day; presser clips rank first.
- **Video** (PRs #20-22): Remotion renderer in `video/`, **Render videos** workflow every 10 min, `social_videos` queue, Reels on Instagram, Facebook and X. Final Reel, Raptordle Reel, stat race and Quote Reel, all live (4.2). First stat race Sunday Dec 6, 3 PM.
- **Voices lane** (PR #20): national takes for the desk's take of the night, kept out of `/feed` and never reposted.

**Dec 5, 2026** (social links, PR #17)
- **Footer social dock** (`components/SocialDock.tsx`): one strip with X, Instagram and Facebook. Each cell shows that account's latest post and how long ago (green pulse under 3 h), from `/api/social` (our own captions from `x_posts` and `social_posts`, 5 min edge cache). Falls back to a plain line per account when the database can't be read, which is always the case on Vercel previews. PostHog event `social_out` (`to`, `where`).
- **Menu sheet:** the X button is now a three-icon Follow row.
- **One list of accounts:** `web/lib/socials.ts` feeds the footer, menu, JSON-LD `sameAs` and `llms.txt`. When the Facebook Page claims a username, change its URL there. (`web/lib/social.ts` is unrelated: X content like polls and trivia.)

**Dec 1, 2026** (growth pass)
- **Fan Diagnosis:** removed seeding. The 19 seeded diagnoses of people who never asked are hidden, `seedDrip` is gone, and admin reruns only work for people who asked. Diagnoses are cool by default; "roast me" gets the roast. New detail (superpower, signature move, game night, posting stats) and share cards in wide, square and story sizes.
- **Raptordle is the front door:** first Jumbotron screen at every moment except a live game. Shared results end with the short link `purpledinos.ca/r` (redirects to /raptordle with UTM tags).
- **No empty rooms:** fan counts show from 10 (`SHOW_COUNTS_FROM`) and leaderboards from 5 people (`SHOW_BOARD_FROM`), in `lib/counts.ts`.
- **Link previews:** Stats Lab, Schedule, Players, Ask, Lab vs You, Email, Wire, Pods and Feed have their own share titles (`lib/seo.ts`).
- One email box on the home page; More menu regrouped (Every day / Numbers / More from the Lab).

**Nov 30, 2026**
- **Menu v2:** live status chip, search any Raptor (⌘K), full-screen More sheet with live previews, phone tab bar with Raptordle streak, header hides on scroll.
- **New homepage:** the Jumbotron hero and a 6-section page (replaced 10 stacked sections; news wire moved to /feed). PostHog events `hero_view`, `hero_nav`, `hero_action`, `home_tab`.
- **Raptordle:** daily game, optional X/email accounts, tag opt-in, weekly and season boards, 9:00 daily post, Monday leaders post and email section.
- **In-game posts:** halftime card and end-of-3rd Vibe Check; #WeTheNorth on game-night posts; game-day cap raised to 8.
- **Lab grades are per-minute and role-adjusted** (bench players were getting D/F 61% of the time; now 24%).
- **Team Pulse dashboard:** power rankings, trends, margin chart, splits, East race, road ahead; every card shareable and downloadable.
- **SEO:** www canonical everywhere, stand-in game id redirects, robots fix so X can show report card images, IndexNow for Bing.
- **Growth:** noon grades post now gets its link (it said "👇" with nothing under it); UTM tags on every share button.
- Game-night grades email; email signups where they matter; fan consensus hidden under 5 votes; Vibe Check re-reads after games in a plain voice; reply-to-grade on X; fix for a poster crash (9:00-14:00).

**Nov 29**
- Schedule page and homepage strip; menu regrouped under More.
- Fast post-game sync from ESPN with stand-in ids; nightly adopts the official id.
- Post spacing (90 min, daily caps, fewer reposts).
- Pods directory, Lab vs You, The Week in Purple, Get on the Wire, Ask the Lab, Sign in with X, 6ix Pack, shareable preview cards. Resend set up; contact ahmed@purpledinos.ca.

**Nov 28**
- Daily Vibe Check (site + X), Fan Diagnosis (24 archetypes, Mood Index), game previews with graded calls, The Company, highlights lane and reel, ESPN backup box scores, proxy hardening, favicon/manifest/JSON-LD/sitemap/llms.txt, Bing verification.

**Nov 27**
- Raptors Twitter feed (19 accounts) with reposts; X v2 (polls, weekly series, over/under, career highs, one link a day, spend guard); advanced stats (PER, rebound/steal/block rates, career progress); Stats Lab v2 (Then vs Now); opponent box scores and league totals.

**Nov 26**
- Launch: Next.js site, Supabase schema, 1995-to-today backfill, nightly job, homepage + Stats Lab on live data, branded post cards, X client, posting engine, Jurassic Park Grades, player pages, Chart Studio, self-healing jobs.
