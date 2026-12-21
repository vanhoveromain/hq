# SportHQ3 — personal training hub (v1)

## Context
- Owner: Rom, amateur hybrid athlete in Brussels: 11-a-side football, running, trail, gym.
- Replaces the Notion system "Sport HQ2" (Sport HQ 1 and 2 were Notion; this is the third version).
- v1 is single-user (me), but structure everything so it can become a public multi-user product
  ("SportHQ") for hybrid amateur athletes (club sport + running + gym).
- Learning project: I know HTML/CSS/JS fundamentals, no React yet. Readable code > clever code.

## Stack (fixed for v1)
- Vanilla HTML, CSS, JavaScript (ES modules). No frameworks, no build step, no npm runtime deps.
- Data: Supabase (Postgres) via supabase-js loaded from a CDN (pinned version).
- **All Supabase access goes through `js/storage.js`.** UI code never imports supabase-js directly.
- Auth: the shared hq login on ownhq.app (`hq-home/auth.js`, since 2026-11-05): email + password, magic link as
  backup, single user. SportHQ3 has no login screen of its own. Row Level Security (RLS) on every table,
  scoped to `auth.uid()`.
- Every table has a `user_id` column (needed for RLS now, and for multi-user later).
- Schema changes only via SQL migrations in `supabase/migrations/`, never ad-hoc in the dashboard.
- JSON export for backup.
- Mobile-first, responsive. Rom logs almost all his runs from the LAPTOP (said 2026-10-23; this line used to say
  "sessions are logged from my phone"), so the laptop log form matters as much as the phone.
- ES modules + magic link need the app served over http (local static server), not opened as `file://`.

## Security
- Never expose or commit the `service_role` key. It never goes in browser code.
- Secrets live in `.env` (gitignored from the first commit). `.env.example` documents the variables.
- The Supabase anon/publishable key is designed to be public; RLS is what protects the data.

## v1 modules
1. **Weekly planner** — week view planned by hand from a session catalogue (+ copy last week, week
   templates). Move, swap, cancel, mark done, link a session to an activity log entry, workout mode.
2. **Activity log** — date, sport, session type, duration, distance (optional), elevation (optional), RPE 1–10, notes.
   No HR zones (I train by feel). Sports (same as Sport HQ2): running, football, muscle training, biking,
   swimming, stair stepper. Football matches carry a match card: opponent, minutes played, goals, assists
   (season totals computed from it).
3. **Races** — upcoming and past, distance, elevation, goal time, result, notes, pre-race checklist.
4. **Body & goals** — weekly weigh-in with trend chart (target −5 kg), personal bests (10k: 46:00).
5. **Dashboard** — this week plan vs done, next race countdown, weight trend, active rule warnings.
6. **Shoes** — name, road/trail, purchase date, retired or not; runs link to a shoe; total km computed.
7. **Training blocks** — name, start/end dates, goal/focus, recap; races link to a block.

## Milestones
1. Supabase setup (tables, RLS, auth) — done 2026-10-12
2. App shell + login — done 2026-10-12
3. Activity log (incl. football match card) — done 2026-10-12
4. Hosting (put the app online so it works on my phone) — done 2026-10-12 (live, tested on iPhone)
5. Shoes — done 2026-10-12
6. Import Sport HQ2 history from Notion (re-runnable until switch day) — done 2026-10-13 (549 activities, 29 races, 8 blocks, 6 shoes);
   final re-import on switch day 2026-10-21 (563 activities, 29 races, 8 blocks, 6 shoes)
7. Weekly planner, in 4 parts: 7a session catalogue (done 2026-10-13), 7b planner (done 2026-10-13), 7c week templates
   (save a week as template / apply a template) (done 2026-10-13), 7d workout mode (done 2026-10-14)
8. Rule warnings — done 2026-10-14
9. Races + checklist + race routine — done 2026-10-14
10. Training blocks — done 2026-10-14
11. Body & goals (weigh-ins, trend chart, PBs) — done 2026-10-14
12. Dashboard (incl. football season totals, shoe km) — done 2026-10-14
13. In 4 parts: 13a JSON export (done 2026-10-14), 13b drag and drop of planner cards (laptop + phone:
    press and hold) (done 2026-10-14), 13c design pass + polish (done 2026-10-14: "A + C", violet), 13d switch day
    (final Notion re-import, big clean, merge to live, phone check) (done 2026-10-21: the app is now the source of truth)
14. Phone feedback round 1 (2026-10-16): 14a timer for timed sets, 14b change the session during a
    workout (+ update the recipe), 14c custom sessions (+ add to catalogue)
15. Phone feedback round 2 (2026-10-19): 15a Home training load (hours per week), 15b sport colours on
    the planner, 15c add details to a "just a sport" session
16. Test round (2026-10-20, Claude tested as a user on a fake database): 16a data fixes, 16b small fixes,
    16c races on the planner, 16d missed-session nudge, 16e smarter warnings, 16f load / taper check,
    16g Sunday weekly review (all built 2026-10-20; migration 20261020000001 applied 2026-10-21)
17. Design round 2 (2026-10-21): 17a line icons, 17b number style, 17c Home A (Today first), 17d race mode =
    Home B in the last 21 days before a REGISTERED race, 17e polish (all built 2026-10-21 in one batch on the
    draft; Rom tests everything locally, then merge to main)
18. Workout mode redesign (2026-10-21, after canvas mock-ups): 18a current exercise as a big card, 18b other
    exercises as short rows, 18c dark strip on top + tab bar hidden, 18d rest bar pinned at the bottom +
    "screen stays on" toggle, 18e polish (built 2026-10-21 on the draft, same way as 17: Rom tests locally, then main)
19. Race page redesign (2026-10-21, after canvas mock-ups): 19a summary first (hero per state), 19b details form
    behind "Edit", 19c routine as day rows + tappable checklist, 19d "Add your result" on a past race (found in
    your log + PB offer), 19e polish (built 2026-10-21 on the draft, same way as 17: Rom tests locally, then main)
20. Design round 3 (2026-10-22, after canvas mock-ups): 20a planner week (⋯ menu, one-row header, stat strip,
    day load tags, warning chips, play button), 20b session menu + one-tap Done that logs it, 20c log form as a
    pop-up page, 20d consistency (back in the top bar, violet links, block page summary first), 20e Me = athlete
    profile + polish (built 2026-10-22 on the draft, same way as 17: Rom tests locally, then main)
21. Change what a planned session is (2026-10-22, Rom's request): 21a "Choose from the catalogue" on a "just a
    sport" session, 21b keeps day / place / status / notes + Undo, 21c "Choose session" on Home's Today, 21e the
    opposite "Clear the session (just <sport>)", 21d docs
22. Unfinished workout fix (2026-10-22, Rom's bug report): 22a workout page "session removed" + Log it anyway /
    Discard, 22b Home / planner banner only when the session is still planned, 22c removing or skipping a
    session frees its saved workout, 22d no underline on links styled as buttons
23. Laptop quick wins (2026-10-23, after Claude's UX review of the laptop version): 23a duration example, 23b hover
    feedback, 23c "Resume workout" on Home, 23d one look for "selected" in the log form, 23e log list without
    repeated titles (built 2026-10-23 on the draft, same way as 17: Rom tests locally, then main). Log search + filter
    by session type followed as its own step (27)
24. Delete race ideas easily (2026-10-23, Rom: "I cannot delete ideas"): 24a bin on each idea card in the Races list,
    24b "Delete this idea" on the idea's page, 24c docs
25. Races list order (2026-10-23, Rom): Upcoming, then Past races, then Ideas
26. Races list: only the last 5 past races + "Show all N past races" (2026-10-23, Rom)
27. Log search + type filter (2026-10-23): 27a storage (filters in the database), 27b type filter, 27c search box +
    "nothing matches", 27d docs
28. Laptop layout pass (2026-10-23, from the UX review): 28a two page widths, 28b Home columns balanced, 28c planner
    header in one row + day headers line up, 28d warning chips one line + amber load banner, 28e "Add" buttons next
    to their section, 28f docs
29. Laptop bigger pieces (2026-10-23; Rom logs almost all his runs on the laptop): 29a two-column log form + cursor in
    Duration, 29b actions next to the content, 29c month view with names + Today button, 29d keyboard shortcuts,
    29e docs. Workout mode on the laptop skipped on purpose (Rom trains with his phone)
30. Phone quick fixes (2026-10-23, after Claude's UX review of the phone version): 30a Week review arrows on one row,
    30b weigh-in Today / Other day, 30c workout mode one dark bar, 30d race / block names in the top bar, 30e "Clear
    session" on one line, 30f docs. Flow round followed as 31; still open: polish (fade on sideways chip rows,
    date on the title line in the Log list)
31. Phone flow round (2026-10-23 / 25): 31a Plan opens on today, 31b compact Plan header, 31c sports on one row in the
    log form, 31d mock-up (round "+" vs full-width Add, Rom: yes), 31e round "+" button, 31f docs
32. New brand colours (2026-10-25, Rom picked them): deep purple #3d0079 + cool grey #e9edf2 page; done 2026-10-25
33. Purple top bar (2026-10-26, Rom: the logo on top should show the brand colour): top bar #3d0079 + white logo
34. Race mode and Me blocks purple (2026-10-26, Rom), so they continue the purple top bar
35. Adjust one planned session without touching the recipe (2026-10-26, Rom: "one long interval run is not the same
    as another", e.g. 6x3min this week); built 2026-10-26 on the draft
36. Shared hq login (2026-11-05, Rom: log in on ownhq.app, not in SportHQ3): built 2026-11-05 on the draft
37. HQ Brand Guidelines v1.0 (2026-11-05, Rom re-worked the HQ brand and asked to re-work the app on it): built
    2026-11-05 on the draft
38. Circuits inside a session (2026-11-08, Rom: "plan a set of multiple exercises, e.g. 3x (10 push ups / 60s
    gainage)"): 38a editor ("Circuit with the exercise above" + rounds per circuit), 38b workout mode (round by round,
    rest only at the end of a round), 38c planner / Home / catalogue display + recipe changes, 38d docs. Built
    2026-11-08 on the draft
39. Polish round ("I'm not a designer" skill, 2026-12-16, Rom asked for it with a before / after preview first):
    39.1 contrast, 39.2 44px tap areas, 39.3 keyboard focus ring, 39.4 reduced motion everywhere, 39.5 motion
    (ease-out, press, sheet slides, toast fades), 39.6 fade on sideways chip rows, 39.7 concentric corners + sheet
    corner fix, 39.8 see-through borders + dvh + dark chart tip. Built on the draft (one commit each), merged to
    main 2026-12-16 (version 202612161718)
40. "Are you sure?" round (2026-12-16, follow-up of 39): 40a askConfirm / askChoice (the app's own sheet), 40b workout
    questions, 40c deletes (+ Retire / Archive instead), 40d Save anyway / Replace / Not run / Remove routine / Clear
    session, 40e weigh-in, PB record and Remove from plan = Undo toast instead of a question, 40f docs. Built on the
    draft (one commit each), merged to main 2026-12-16 (version 202612161734)
41. "I'm not a designer" round 2 (2026-12-20, Rom asked for it with a before / after preview first; this time on the
    REAL screens, fake database): A1 race / block cards keep their own height on a phone, A2 Home laptop columns
    balanced, A3 log form "More…" chip, A4 planner done card = what you logged, B5–B8 empty states (Body, Home load,
    Me / Home tiles, Races), C9 spacing tokens. Built on the draft (one commit each), merged to main 2026-12-20
    (version 202612202312, together with the save-flow fixes)
42. Fixes from the "criticize my app" review (2026-12-20, score 73.7/100 preliminary; Rom picked F1–F4): F1 log form
    errors under the box + cursor there, F2 summary Edit in its corner (laptop), F3 tab bar first for the keyboard,
    F4 one "could not load" message with Try again. Built on the draft (one commit each), merged to main 2026-12-20
    (version 202612202336)
43. Empty states, the rest (2026-12-21; a parallel draft "41" was merged with main, main's 41 / 42 kept): 43a Home
    Weight / Shoes empty tiles, 43b Me tiles Loading… first (were "No weigh-in yet" while loading), 43c "Loading…"
    waits 400 ms, 43d Races "No race coming up" card when there are races but none upcoming. Built on the draft
    (one commit), merged to main 2026-12-21 (version 202612211508)
44. Log list: date on the title line (2026-12-21, last item of 30 / 39): phone rows = type left, date right on one
    line, then the title / match line and the numbers. Built on the draft, merged to main 2026-12-21 (version 202612211516)
45. Review fixes (2026-12-21, from Claude's second "criticize my app" review, 77.3/100 preliminary; Rom picked 1–3):
    45a planned hours include your usual time for sessions without one (≈), 45b Me at 320px, 45c no live <main>.
    Built on the draft (one commit each), merged to main 2026-12-21 (version 202612211835)

## Training rules (live in `js/rules.js`, never hardcoded in UI)
Rules are data + small pure functions so future users can define their own.
- Categories: heavy legs (leg explosivity, intervals, team training, match, race), easy run, upper body, rest.
- Warn when two heavy-leg sessions fall on consecutive days.
- Leg explosivity OR intervals, never both on the same day (any day; was "Monday" until 2026-10-14).
- Race routine (RACE_ROUTINE): race day + light activation jog 2 days before; full rest the day before
  (rule rest_before_race warns if anything is planned then). A planned match wins over the jog.
- Nothing else on race day (race_day_clash); races from the Races tab count even before their routine is planned.
- Load (LOAD_RULES): warn on a week > 1.3 × your usual (4-week average); race week: ~70% of usual sessions max.
- Habit rules can be muted per pattern ("this is my normal pattern"); race rules can't.
- Shoes: warn from 700 km, suggest replacing at 800 km (configurable in SHOE_RULES).
- No automatic default week (decided 2026-10-13): Rom plans each week himself (catalogue, quick-add,
  copy last week, later templates). The Thu/Fri A/B swap was dropped.

## Ideas for the public version ("SportHQ", not v1)
- Each user defines their own training rules (turn rules on/off, change them, create new ones:
  e.g. which session types count as "heavy legs", rest days needed, max sessions per day). The rules
  are already data in rules.js (TRAINING_RULES) so they can later move to a per-user table.
- Each user defines their own sports / session types / categories (same reason).

## Out of scope for v1
Multi-user, social, payments, Strava/Garmin sync, nutrition, life organisation.

## Conventions
- Dates: weeks start Monday; store calendar days as Postgres `date` (no timezone surprises).
- Durations/times stored as integer seconds; formatted for display in one helper.
- Enumerations stored as `text` + `CHECK` constraint (easier to evolve than Postgres enums).
- Table and column names: `snake_case`. JS variables/functions: `camelCase`. Data rows keep their
  database column names in JS (`activity.duration_s`) so code and tables match. One module per view in `js/views/`.
- Anything the user typed is inserted into HTML via `escapeHtml()` (or `textContent`).
- Comments where logic isn't obvious. Small functions. No clever one-liners.

## How we work
- Workflow: build on the working branch (the "draft") -> test locally -> commit + push the draft.
  Since 2026-10-14 (after step 9): NO pull request per step. Merge into `main` (GitHub Pages publishes
  it: https://vanhoveromain.github.io/hq/sporthq3/) only when Rom wants to test on his phone, and
  before switch day. Every step is still committed and pushed, so nothing is lost.
- Before every pull request: run `node tools/bump-version.mjs` (new `?v=` on every file address, so
  phones fetch the whole new version together instead of mixing old and new saved copies).
  Local testing: `python3 serve.py` (no-cache server) instead of `python3 -m http.server 8000`.
- Database migrations are NOT drafts: one database serves local and live. Always flag them, and make
  them backward-compatible (add first, remove only after the new code is live).
- Plan first, then wait for approval. One milestone at a time.
  Exception asked by Rom on 2026-10-21 for step 17 (design round 2): all of 17a–17e built in one batch on
  the draft (each part still its own commit), Rom tests everything together locally, then merge to main.
  Same way for 18, 19 and 20 (design rounds after canvas mock-ups).
- After each milestone: stop, explain how to test it, wait for confirmation, then commit with a clear message.
- Briefly explain key code decisions (and any JS/SQL concept that may be new).
- Explain simply, "like I'm 10": plain words, everyday analogies, no unexplained jargon.
- Ask instead of assuming. Point out flaws in the plan proactively.
- Notion "Sport HQ2" is read-only for this project: never create, edit or delete anything there.

## Decisions log
- 2026-12-21: review fixes (45; no migration), from Claude's second "criticize my app" review (real screens on a
  fake in-memory database again: a mock /_hq/auth.js served by Playwright, nothing committed; 17 screens at 390 light
  / dark, 1440, 768, 320 and with no data; keyboard walk on the laptop planner; 77.3/100 preliminary, contrast and a
  real screen reader not tested). 45a utils/plan.js usualDurations(activities) = your MEDIAN logged duration per
  "sport|type" (fallback: per sport); plannedSeconds(sessions, usual) counts a session with no target time and no
  logged time with that usual time and returns { seconds, estimated, missing }. Home's training load uses the 7
  weeks before this one, the planner strip the 4 weeks before the shown week (the same list as its load check).
  Shown as "≈ 8h48 planned" + a hint on Home ("N sessions without a planned time count with your usual time…"),
  "/ ≈ 8h48" with a title in the planner strip; missing (no history for that kind) still has its own hint. Before:
  a week of 9 sessions said "2h55 planned" (team trainings, match, long runs counted 0). The big jump / race week
  notes are NOT affected (they use logged hours and session counts). 45b < 360px: .me-year .num 1.45rem (was 1.9:
  "104h27 training" pushed the page sideways at 320px) and .me-page .tile-label may wrap ("Season 2026–27" was cut).
  45c <main> lost aria-live="polite" (a screen reader could read the whole screen after every redraw: F5 of 42);
  index.html #screen-announce (visually hidden, aria-live polite) gets the screen title on every change of screen
  (main.js). Toasts keep role="status". Checked on the fake database: 0 errors, no sideways scroll at 320 / 390 /
  1440, empty data; the review's other findings (4–8: empty week "Rest" tags, Monday zeros, phone card title wrap,
  next-day link hint, year in week labels) not done.
- 2026-12-21: Log list date on the title line (44; no migration). log.js activityHtml: the phone row's first line is
  .activity-head = the session type (.activity-title, wraps when long) + the date (.activity-date, never wraps) at its
  right end; then the title (if shown), the match line, the numbers. One line less per row (a 5-session week: 552 ->
  450px at 390 and 320px). The date stays .activity-meta, so the laptop table (own Date column) is unchanged. Closes
  the last open item of 30 ("date on the title line"). Checked on the preview page (log44.html in the before / after
  artifact; light / dark, 390 / 320px); the real list needs Rom's login.
- 2026-12-21: empty states, the rest (43; no migration). RULE: "nothing saved yet" is never a hidden tile, and never
  shown while still loading or after a failed load. dashboard.js emptyTile(el, { href, iconName, label, prompt }) =
  a dashed, flat tile (.dash-tile.is-empty) with one violet line saying what to do ("Add your first weigh-in ›")
  that opens the screen where you do it; used on Home (Weight, Shoes) and Me (Body & goals, Shoes, Training blocks:
  "Plan your next block"). drawShoes returns false when no pair is in use (callers choose the empty tile). Home's
  Season, 10k and Block tiles stay hidden when empty (not every athlete plays football / has a 10k time; the block
  shows on the race card). Me tiles start as "Loading…" and show "Could not load" on an error. Races: races saved
  but none upcoming = a dashed card "No race coming up" + Add a race (text adapts when ideas exist; no race at all
  keeps 41 B8). .empty-state = bold line + muted explanation (max 46ch) + optional button; no decorative icon.
  Every "Loading…" has class .loading (+ role="status"): it fades in after 400 ms, so a quick screen never flashes
  the word. Process note: a second session had built its own 41 / 42 on main meanwhile; the draft took main as is
  (merge, main wins) and only the parts main didn't have were redone as 43. Checked on the preview page (empty.html
  in the before / after artifact; light / dark, 390px / 1100px); the real screens need Rom's login.
- 2026-12-20: review fixes (42; no migration), from Claude's "criticize my app" review (fake database, 1440 / 768 /
  390 / 320px, light / dark). F1 log form: readForm's errors carry `field`; the message is a .field-error under that
  box (aria-invalid + aria-describedby), the cursor moves there and the box scrolls to the middle of the screen; it
  goes when you type in the box or at the next Save. Before: the message was the #form-status line, below the screen
  on a phone and behind the Save bar (Save looked like it did nothing). Non-field errors still use #form-status.
  F2 race / block / idea summary on a laptop: ".race-sum > .sum-edit { position: absolute }" (39's ".small-button {
  position: relative }" came later in the file and won, so Edit sat top left above the pill). F3 index.html: the
  <nav id="tabbar"> (aria-label "Main") now comes BEFORE <main>; both bars are fixed by CSS, so nothing moved (10
  screens pixel-identical) but the keyboard goes Sport HQ -> Home … Me -> the page (the tabs came after the whole
  page). F4 utils/loadError.js showLoadError(el, message, retry) = one red message + "Try again" (role="alert").
  Home: a failing card is hidden and ONE #dash-error box at the top says "Could not load everything on Home: …";
  Try again draws Home again (with no connection the same error showed in 9 cards). Log: a failing first page
  replaces "Loading…" with the message + Try again (reload); a failing "Load more" keeps the list and says so in the
  status line. Other screens keep their own "Could not load …" text (no retry yet). Not done from the review: F5
  (main has aria-live="polite": a screen reader may read the whole screen after every redraw; untested), F6 (320px
  cut labels), F7 (plain "Loading…" text).
  Merged to main 2026-12-20 (version 202612202336).
- 2026-12-20: week review nudge fix (no migration). Home showed "Your week is done: two minutes to look back?" on a
  Sunday (and "Last week is done" on Mon / Tue) even when that week had nothing planned and nothing logged.
  dashboard.js drawReviewNudge now also loads that week's planned sessions and activities (with the review, in
  parallel) and shows no nudge when both are empty. Skipped sessions still count as planned (a week you planned and
  skipped is worth a look back). Checked on the fake database: empty week = no nudge, full week = nudge.
  Merged to main 2026-12-20 (version 202612202316).
- 2026-12-20: "I'm not a designer" round 2 (41; no migration). Reviewed on the REAL screens this time: a fake
  in-memory database stands in for hq-home/auth.js (Playwright serves a mock /_hq/auth.js with made-up data; nothing
  committed, no login, no real data), phone 390px / laptop 1000 + 1280px, light / dark, full and empty data. Rom saw
  before / after screenshots before the merge. A1 phone: race / block card grids used grid-auto-rows 1fr on ONE
  column, so every card took the tallest card's height (empty bottom halves); equal heights now only >= 1000px
  (cards side by side). A2 Home laptop: the tiles moved from .dash-side to .dash-main under This week (dashboard.js;
  phone order unchanged, CSS order), the right column keeps race + training load; tiles = one row from 1200px
  (auto-fit, min 128px), 2 per row below (at 1000px 4 in a row cut "Season 2026–27"). Left column still fits one
  screen (28b's aim). A3 log form "More…": the frame of a type chip (40px, border, white) with violet text (it had
  half of the .chip-button look). A4 planner done card: the main line = what you logged ("47:00 · 8.1 km", no
  "Logged:" prefix), a second line "plan 45:00 · 8 km" only when the plan differs; before it was
  "45:00 · 8 km · Logged: 47:00 · 8.1 km" (3 lines in a laptop column). B5 Body: no weigh-in = a Trend card that says
  what comes there and how to start (was hidden); PB hint "Found in your 0 logged runs…" = "Your bests fill in by
  themselves from the runs you log…"; "Records added by hand (0)" = "Add a record by hand". B6 Home training load with
  nothing logged in 8 weeks and nothing planned = one line + "Log a session" (was 0h / avg 0h / 8 empty columns).
  B7 Home / Me tiles: an odd LAST visible tile spans the row (`:nth-child(odd of :not([hidden]))` +
  `:nth-last-child(1 of :not([hidden]))`; not on Home's one-row laptop tiles). B8 Races with no race at all: "No
  races yet…" + an inline "Add a race" button (the existing text stays when races exist but none is upcoming).
  C9 spacing tokens --space-4 … --space-64 (the HQ brand's 4px scale: 4/8/12/16/20/24/32/40/48/64) in :root; every
  on-scale gap / padding / margin value (383) now uses them; off-scale values (2, 6, 10, 14, 18px…) and negative
  margins left as they were on purpose (moving them would shift screens). Checked: 22 screens pixel-identical before
  / after C9. New CSS in a "Step 41" section at the END of style.css, one block per point. Seen in passing, not
  changed: Home's "Your week is done" review nudge also shows on a Sunday with nothing planned or logged (fixed the
  same day, see the entry above).
  Merged to main 2026-12-20 (version 202612202312).
- 2026-12-20: save-flow fixes (no migration), from Claude's quick code review. 1) toast.js awaits the Undo action
  and catches its error once for every Undo: a failed Undo shows "Could not undo: …" (it failed silently before;
  one-tap Done and the auto-link Undo had no handling of their own). 2) No duplicate activity on retry: the log
  form keeps the activity's id once it exists (savedId), so Save after a half-failed save (match card, or ticking
  the planned session) updates that activity; saveActivity's error carries error.savedActivity when only the match
  card failed; a NEW activity no longer sends the "delete its match card" request. 3) Deleting an activity (log
  form) and one-tap Done's Undo reopen the planned session FIRST, then delete; if the delete fails the session is
  put back as it was (done, linked, frozen details). Rom tested each one locally (DevTools offline / blocked
  requests). Merged to main 2026-12-20 (version 202612201844).
- 2026-12-16: "are you sure?" round (40; no migration). RULE: never call window.confirm() in this app; use
  js/utils/confirm.js. askConfirm({ title, message, confirmLabel, danger, cancelLabel }) -> true / false;
  askChoice({ title, message, choices: [{ value, label, kind: "primary" | "danger" | "secondary" }], cancelLabel })
  -> the value or null. Both are built on openSheet (bottom sheet on a phone, centred on a laptop, the 39 slide):
  the button names the action ("Delete race", never "OK"), destructive = red .confirm-danger (dark mode: dark text
  on the light red), a quiet Cancel that has `autofocus` (Enter by reflex never deletes), Escape / a tap outside =
  Cancel. The answer comes a moment later, unlike confirm() which froze the page: the caller must `await` it, in an
  async function. utils/savedWorkout.js: releaseWorkoutOf is now ASYNC (every caller awaits it): "Discard it" (red)
  or Cancel = "Keep it, to log later" (the old "OK = discard · Cancel = keep" text is gone); handleUnfinishedClick
  still returns true at once and asks inside its own async step; confirmDiscard(workout, done) shared with the
  workout page. Replaced: workout stop / discard / finish with sets left / start while another is in progress
  (Cancel = "Back to <workout>"), deletes of race, idea, block, activity, week template, Save anyway (overlapping
  block; Cancel = "Change the dates"), Replace template, Mark as not run, Remove routine, Clear a custom session.
  Shoe delete = askChoice "Delete pair" / "Retire instead" (saves retired: true, toast, back to Shoes); catalogue
  delete = "Delete session" / "Archive instead" (archived: true); the "instead" button is hidden when the pair /
  session is already retired / archived. NO QUESTION any more (Rom's choice, 2026-12-16): deleting a weigh-in, a PB
  record, or "Remove from plan" happens at once with a toast + Undo: Undo re-saves the weigh-in (saveWeighIn, same
  day / kg / notes), the record (savePersonalBest without its id = a new row) or the planned session
  (createPlannedSession(session): a NEW row with the same day, position, status, recipe, links, details and notes;
  a saved workout discarded at removal is not brought back). Checked on the preview page (light / dark, 390px:
  Cancel focused first, Escape = cancel, each button's answer, no dialog left behind); the real screens need Rom's
  login. Syntax check of every module as an ES module (node --check on a .mjs copy: on a .js file node skips the
  check of `await` in a non-async function).
- 2026-12-16: polish round (39; no migration), from the "I'm not a designer" skill review. Rom saw a before / after
  page first (private claude.ai artifact "Sport HQ polish round: before / after": the same components with the old
  and new style.css side by side, made-up data, no login). All new CSS sits in one "Polish round" section at the
  END of style.css, one block per point (P2–P8), so each is easy to find or undo; only a few rules changed in place.
  39.1 contrast: toast "Undo" in light mode = --strip-accent (was the accent on charcoal, 2.9:1); placeholders at
  full --muted (the 0.7 opacity gave 3:1). 39.2 tap areas: 16 small controls (chips, day "+", ↑ ↓, warning chips,
  Week | Month, toast Undo, laptop tabs…) get an invisible centred ::before of at least 44 × 44px, so they look the
  same (they are position: relative now; never give them their own ::before). .checkbox rows and .more-chip are
  44px tall. 39.3 focus: one 2px accent ring with :focus-visible (keyboard only) on links, buttons, summary, chips;
  no ring after a mouse click; light violet on the charcoal strip / bar / toast; text boxes keep :focus. 39.4 a
  global prefers-reduced-motion rule (every animation / transition ends at once); the smooth scrollIntoView in
  workout.js and planner.js uses "auto" when reduce motion is on. 39.5 tokens --ease-out cubic-bezier(0.22, 1, 0.36,
  1) / --ease-in replace the default `ease`; buttons, chips, tiles and ticks sink to scale 0.97 on press (the
  `scale` / `translate` properties, separate from `transform`, so they never fight an existing transform); the sheet
  slides up (laptop: fades in at 96%) in 260 ms; sheet.js close() adds .is-closing, closes the dialog 180 ms later
  (a second tap is ignored; Escape = the same slide, via the cancel event); toast.js dismiss() fades the toast out
  (.is-leaving, 160 ms). 39.6 phone: the Log sport chips and Stats filter rows run to the screen edges (−16px
  margins) and fade there with mask-image (closes the "fade on sideways chip rows" item of 30). 39.7 --radius-inner
  4px for boxes inside a padded card / day (plan cards, month / strip days, race / sheet fact boxes, warning line,
  found run, hero resume); .view-switch frame 10px around its 6px pills; .sheet top corners 16px / 16px (were 8 /
  16, a bug). 39.8 --border = rgb(36 36 36 / 0.11) (dark: rgb(255 255 255 / 0.11)), --card-border-hover 0.18: the
  same greys as --hq-border(-strong) on the page, but they adapt to tinted panels (hq-tokens.css itself unchanged,
  it stays a copy of brand/); .sheet max-height 85dvh (85vh kept as a fallback); dark mode chart tip lifted by
  --hq-subtle, no shadow. Left for later (each its own round): the 22 native confirm() popups, empty states for Body
  (no weigh-ins) and hidden Home tiles, spacing tokens. Checked on the preview page (light / dark, 390px); the real
  screens need Rom's login, so Rom checks them on the phone.
- 2026-11-08: circuits inside a session (38; NO migration: exercises is already jsonb). A circuit = consecutive
  exercise lines with the same `block` number + the circuit's `rounds` on each line ({ name, reps, block: 1,
  rounds: 3 }; no `sets` in a circuit). Lines without `block` are normal exercises. utils/circuits.js: groupLines,
  groupOf, inCircuit, withCircuits (an OLD session-wide `rounds` = one circuit of the whole list; one exercise with
  rounds = that many sets), totalSets, circuitCount. Editor (catalogue.js): the session-wide "Rounds" box is gone;
  each line (but the first) has "Circuit with the exercise above"; the first line of a circuit gets a "Circuit ·
  Rounds" head (pre-filled with its sets), lines of a circuit hang together with a violet bar and hide Sets; ↑ ↓
  swap exercises but the circuits stay in place (linked ticks + rounds belong to the position); saving writes
  `rounds: null` + block/rounds per line (an old recipe is converted the first time it is saved); a circuit left with
  one exercise becomes sets. Workout mode (workout.js): newWorkout / loadWorkout turn an old session-wide rounds into
  one circuit (workout.rounds is always null now); inside a circuit it goes round by round (exercise with the fewest
  ticks), then on to the next exercise; REST ONLY AT THE END OF A ROUND (Rom chose this, 2026-11-08), hint "No rest:
  straight on to the next exercise of the round"; the Now card shows "Circuit · 3 rounds: Push-ups → Gainage" + ✎
  for that circuit's rounds; Up next rows of a circuit have a violet bar. recipeChanges lists "Push-ups: 3 → 4
  rounds"; recipeFromWorkout / workoutSnapshot keep block + rounds. Planner card "· 1 circuit", sheet facts
  "N sets · 1 circuit", sheet list shows a circuit as "3 rounds:" with its exercises inside; Home hero and catalogue
  list say circuits instead of rounds. Old done photos with a session-wide rounds still show right (withCircuits).
  Checked on a fake database at 390px: editor, workout (rest / no rest / rounds change), planner sheet.
- 2026-11-05: HQ Brand Guidelines v1.0 (37; no migration). Rom's new brand kit (brand/guidelines-v1.0/) replaces the
  deep purple (32–34). App name shown = "Sport HQ" (title, manifest, top bar); the folder / backup file keep
  "sporthq3". css/hq-tokens.css (copy of brand/hq-tokens.css: --hq-* tokens + Geist @font-face, fonts in css/fonts/)
  loads before style.css; style.css's own tokens now point at it, so every screen kept its classes. Accent = muted
  violet #75638F (links / lines / buttons; dark mode #B9A9D3 with dark text), page #FAFAF9, flat white cards with a
  #E5E5E3 border (no shadows), radius 8px (pills 6px, circles stay round). Top bar = white with a border: the
  <hq-switcher> (Sport HQ symbol + name + menu to the other HQs; phone < 480px: symbol only) loaded by main.js from
  ownhq.app/switcher.js (localhost: /_hq/switcher.js), back links in violet; laptop tabs = grey, active = violet on
  pale violet. Saturated blocks are gone (guidelines §07): Today hero, race mode, race page summary and Me header =
  pale violet panels with dark text (--hero-* / --race-mode-* tokens). Workout strip / bar stay charcoal #242424
  (new --strip-text). Numbers = Geist Sans 600 with tabular digits (Barlow Condensed removed; fonts/ deleted).
  Sport and RPE colours muted (still never green / amber / red); amber hex values became --warn-text / --warn-line.
  Icons: icons/sport-hq.svg (favicon, top bar), sport-hq-icon-180/192/512.png (from brand/export.mjs).
  Checked on a fake database: Home, planner, log, log form, race page, Me; light / dark; 390px / 1280px.
- 2026-11-05: shared hq login (36; no migration). Rom: "when you access HQ you log in; then you can go to any
  sub-HQ; open a sub-HQ directly without passing by HQ = log in too". The login page is ownhq.app (hq-home/index.html
  + home.js); hq-home/auth.js owns the ONE Supabase client (same project, same user, same pinned supabase-js) and
  keeps the session in cookies for the whole ownhq.app domain (Domain=ownhq.app, split into hq-auth.0, .1… because a
  cookie holds ~4 KB), so every *.ownhq.app site shares it (localStorage is per site and couldn't). storage.js loads
  it with `await import("https://ownhq.app/auth.js")` (localhost: "/_hq/auth.js", served by serve.py from
  ../hq-home/); hq-home/vercel.json allows that cross-site load (CORS). main.js: requireLogin() = the user, or off
  to ownhq.app/?next=<this address> and back after logging in (next = https://*.ownhq.app only); a logout here or on
  another hq site (noticed when the tab comes back) = back to the login page. views/login.js and js/config.js
  removed (keys live in auth.js). Everyone logs in once more after the switch (the old session was in
  localStorage). The live workout is unaffected (still localStorage). GitHub Pages copy no longer logs in
  (not an ownhq.app site). RISK to check on the iPhone home-screen app: the login now happens on another site
  (ownhq.app), which iOS may open outside the app; if the app can't log in, re-add it to the Home Screen.
- 2026-10-26: Home "Log it" button (no migration). Rom often runs without SportHQ open and logs afterwards; the
  icon-only pen next to "Start workout" / "Resume workout" was easy to miss. It is now a labelled, outlined
  "Log it" button (.hero-button.is-secondary, dashboard.js heroSessionHtml), narrower than the main button.
  "Just a sport" sessions keep "Log it" big + the small play icon. Planner: today's planned session (with or
  without a recipe) gets a "Log it" pill next to the round play button (planner.js sessionCardHtml, .plan-quick /
  .plan-log); on the laptop's narrow day columns both sit under the card text, "Log it" stretched, no pen icon.
- 2026-10-26: adjust one session only (35; no migration). Rom could only change a planned catalogue session by
  editing its recipe (= every planned session using it). Rom chose "becomes a copy" over "stays linked + override"
  (the override would touch done / reopen, workout mode, copy week and templates). plan.js canAdjustSession =
  planned + has a recipe + not race routine. Planner session menu: "Adjust this session only" (above "Edit the
  recipe") -> #/custom/<id>; catalogue.js renderCustomEditor pre-fills from the recipe (snapshotOf), title "Adjust
  this session", intro names the day and the recipe. Saving = a custom session (template_id null, details + custom:
  true, sport and session type kept so the rules still count it); the recipe is never changed. Trade-off: that
  session no longer follows later recipe edits, and a week template saved from it keeps only its sport (the
  existing custom-session warning says so). "Clear session" / "Choose from the catalogue" still work on it.
- 2026-10-26: race mode and Me blocks purple (34; no migration). --race-mode-bg = #3d0079 (light and dark), so
  the blocks glued to the top bar continue it; the upcoming race page summary (.race-sum.is-dark) uses the same
  token and turns purple too. --race-mode-empty = rgba(255, 255, 255, 0.2) (week segments still to come); the Me
  avatar = --race-mode-soft + white initial (#5b2a9e didn't show on purple). Lilac accent 6.9:1 and grey text
  #d3d6de 9.8:1 on #3d0079. --race-mode-button stays #5b2a9e (the Today card's button in race mode is on white).
- 2026-10-26: purple top bar (33; no migration). Rom: the lilac logo on the charcoal bar didn't show the new
  colour. --topbar-bg = #3d0079 (light AND dark mode), header logo = white (sporthq3/icons/logo.svg, from
  brand/export.mjs, same drawing as sporthq-mark-white.svg); theme-color / manifest theme_color = #3d0079.
  The workout strip, workout bar and Finish button stay charcoal through a new token --strip-bg (#13111a,
  dark #08070b); they used --topbar-bg before. Race mode block and Me header keep --race-mode-bg (charcoal),
  so they now sit under a purple bar instead of continuing it: Rom checks how that looks. Back links / the
  top bar button keep the lilac --strip-accent (6.9:1 on #3d0079). Brand book updated.
- 2026-10-25: brand colours (32; no migration). Rom picked deep purple #3d0079 (accent, hero, links, bars,
  logo tile) and cool grey #e9edf2 (page background), after a side-by-side preview against the old violet.
  Derived by Claude, all tokens in style.css: greys turned cool to sit on the blue-ish page (muted #5b6472 keeps
  4.5:1 on #e9edf2; text #161922, border #d6dce4); top bar stays charcoal (#13111a, a touch of purple).
  Dark mode: #3d0079 is unreadable as text on dark (1.3:1), so links / active tab / lines use lilac #c4a5ff
  (also the infield on the logo tile, the strip accent and the race-mode accent); the hero keeps #3d0079 as a
  fill. --race-mode-button = #5b2a9e (a lifted purple: #3d0079 vanishes on the dark race block). Logos and
  app icons regenerated with brand/export.mjs. Sport HQ = deep purple in the HQ family (was violet).
- 2026-10-25: phone flow round (31; no migration). Phone = under 1000px; laptop unchanged. 31a planner.js
  scrollToToday(): only this week, only after the FIRST drawing of the week (redraws after add / move / tick never
  jump), instant scroll so today's card sits under the top bar, skipped when it's already in the top 60% of the
  screen. 31b the load note is a button (aria-expanded): phone = one amber line with its first sentence (text before
  the first ". "), tap = the whole note; laptop = the whole note. Block link + Week review on one line, a long block
  name ends in …. 31c rules.js SPORTS `short` (Run, Football, Gym, Bike, Swim, Stairs); phone log form = 6 small
  tiles on one row (the full name visually hidden, kept for screen readers; base tile style now `.sport-tile >
  span`); laptop keeps 3 × 2 with full names. 31d/31e Rom chose the round "+" from a mock-up (it replaces the
  2026-10-20 full-width Log button on a phone): .add-button markup = "+" span + text span + aria-label; phone CSS =
  fixed 58px circle bottom right above the tab bar (safe areas), .view gets extra bottom room, toasts move above it;
  laptop shows "+ Add …" as before (Log toolbar, title row of Races / Shoes / Blocks, Catalogue on top).
- 2026-10-23: phone quick fixes (30; no migration). 30a review.js used an old .week-nav header with no styling
  left (‹ title › stacked): now the planner's .week-head + .nav-button, a 44px .nav-spacer when there is no next
  week. 30b Body weigh-in: Today / Other day chips above one row kg + Save; the date box only for another day
  ("Today" resets it to today); was cut on a phone. 30c < 720px: .is-workout:has(.workout-strip) .topbar hidden,
  the strip gets the notch padding (env(safe-area-inset-top)); the workout's error / orphan pages keep the top bar
  (no tab bar there: their only way out). 30d topbar.js setPageTitle: race / block name ("New race" / "New block"),
  set only if the address is still that page when the data arrives; top bar grid = minmax(max-content, 1fr)
  minmax(0, max-content) minmax(max-content, 1fr) so the title takes what's left and ends in …; laptop title max
  28vw. 30e planner session menu: "Clear session" + hint "just <sport>"; a sheet row with a hint keeps its label
  on one line and cuts the hint (the catalogue hint shows "3 runnin…" at 390px, nothing at 320px: accepted).
- 2026-10-23: laptop bigger pieces (29; no migration). Utility classes .laptop-only / .phone-only (1000px). 29a log
  form: .log-col wrappers (display: contents on a phone) -> >= 1000px a 2-column grid on the wide page width: left
  When / Sport / Type (+ banners), right numbers card, match card, RPE, shoes / title / notes; Save bar full width.
  New activity on a laptop (min-width 1000px AND hover: hover) focuses Duration (Rom: yes; never on a phone, never
  when editing). Enter already saved from any box (implicit form submit; Notes is a textarea). 29b setTopbarAction
  { phoneOnly }: the top-bar button hides on a laptop where the screen shows the action by its content: race and
  block pages = "Edit" in the .race-sum card's corner (topbar.js addSummaryEditButton; in topbar.js because
  races.js already imports blocks.js), planner week = links Copy last week · Templates · Catalogue · Manage
  templates (same actions as "⋯"), month = Session catalogue · Week templates, Me = no gear (Settings row on the
  page). 29c laptop month: monthDayNames() = races, planned sessions not skipped, unplanned logged activities,
  each as badge + name, MONTH_NAMES_SHOWN = 3 then "+N more", title = full list; phone keeps the icons. headHtml
  { todayHref }: a "Today" button after › on a laptop when another week / month is shown (phone keeps "Back to this
  week"). Phone fix: a long week title wraps instead of running under the arrows. 29d js/utils/shortcuts.js: N, ← →
  (planner, clicks .week-head > .nav-button), T, /, ?; never in a box, with a dialog open, with Cmd / Ctrl / Alt,
  or without the tab bar; ‹ › / Today titles name their key; Settings "Keyboard shortcuts" card (laptop only).
- 2026-10-23: laptop layout pass (28; no migration). Phone layouts unchanged unless said. 28a tokens --page-narrow
  (760px: base .view = Me, Settings, log form, editors, review, block page) and --page-wide (1200px: Home, Log, Stats,
  Races + race page, Body, Shoes, Blocks, Month); planner week keeps 1400px. 28b Home: #dash-load moved into
  .dash-side (under the tiles; phone order unchanged thanks to CSS order); >= 1000px each Today session = one grid
  row (name left, buttons right, buttons min 200px); race mode's strip hidden >= 900px (Rom: yes, laptop only).
  28c planner: headHtml takes stripHtml, the done / load / warnings strip lives in the head row: laptop = inline
  between ‹ › and Week | Month (no card look), phone = order 5 + full width (a card on its own line, as before);
  day header on laptop = grid, line 1 date + "+", line 2 .day-tags (Today + load tag, min-height kept when empty,
  load tag cut with … if the column is narrow) so every day's first card starts at the same height. Also fixed the
  320px phone strip ("2h38 / 4h55" ran into the warnings count: columns sized to their content there). 28d rules.js
  warnings get `tiny` ("Sun → Mon", "Explo + intervals", "Rest before race", "Busy race day"); the laptop's day
  columns show it on one line (title = full message on mouse-over, tap as before), the phone keeps `short`; the
  planner's load banner = amber text on a card like Home's note (was grey). 28e Races / Shoes / Blocks on a laptop:
  "+ Add" is placed at the right end of the first section's title row (absolute in .wide-page), counts follow
  their label; Shoes got an "In use" section title (all widths).
- 2026-10-23: Log search + type filter (27; no migration). storage.js listActivities({ sport, sessionType, search }):
  everything filtered in the DATABASE (like the sport chips), so "Load more" pages stay 30 matching sessions.
  sessionType = a key, "none" (is null: "just a run") or "all". search = title OR notes OR a match card's opponent,
  ignoring capitals: the opponent lives in match_stats, so it is looked up first (ilike) and its activity ids join
  the or(...) filter (title.ilike."*x*", notes.ilike."*x*", id.in.(...)); the quotes keep spaces and dots, and
  cleanSearch() turns characters that mean something in a filter (% _ * , ( ) " \ :) into spaces first. Checked
  against the live API that these filters parse. views/log.js: a search box under the sport chips (searches once
  you stop typing for 350 ms, or on Enter) and, once a sport is picked, a type box (All types, the sport's types,
  "No type (just <sport>)"); all three combine. A request counter drops late answers (replaces the old sport-only
  check). Remembered per device: the sport only (as before); the type resets when the sport changes, the search is
  a one-off. Nothing found = "Nothing matches "…"" (or "No sessions of that type") + Clear search / Show all types.
  Laptop: search + type on one row under the chips; phone (< 700px): the type box on its own line.
- 2026-10-23: Races list shows the 5 most recent past races (26; no migration; races.js PAST_SHOWN = 5), then a
  centred "Show all N past races" button that adds the older ones in place (the count in "Past races (N)" stays the
  full total). Not remembered: the list is back to 5 next time. Reason: about 29 races came from Notion, mostly
  past, and since 25 they sit above the Ideas, which would end up far down the page.
- 2026-10-23: Races list order (25; no migration). Rom: Upcoming (registered / to register) first, then Past races,
  then Ideas last (was Upcoming, Ideas, Past). Only the order of the sections changed (races.js renderList); each
  group keeps its sorting and card look.
- 2026-10-23: delete race ideas (24; no migration). Rom couldn't find how to delete an idea (it was Edit -> bottom
  of the form -> Delete). races.js deleteIdea(race) = confirm "Delete the idea "<name>"?" -> releaseWorkoutOf its
  routine sessions (an idea with a date may have some) -> deleteRace (checklist goes too, cascade) -> toast
  "Deleted: <name>"; no Undo (putting a race back would mean rebuilding its checklist; the question guards
  mistakes). 24a list: each card of the Ideas group (groupOf = "ideas") gets a bin button in its corner, NEXT to
  the card link (a button inside a link isn't allowed; .race-idea-item wrapper, 44px target, grey, red on hover
  with a mouse); the list redraws after. 24b race page: a quiet red "Delete this idea" link under the summary
  when the race is in the Ideas group, then back to #/races. Upcoming and past races keep Delete inside Edit
  only (no stray-tap delete of a real race).
- 2026-10-23: laptop quick wins (23; no migration), from Claude's UX review of the laptop version (screens checked
  at 1440 / 1280 / 1100 px on a fake database). 23a the empty Duration box showed "45:00" big and dark, as if
  filled in: the example is now "e.g. 45:00" in the normal font, light grey (::placeholder on .big-input and
  .mid-input). 23b hover: only inside @media (hover: hover) (= a real mouse; a phone would keep a hover look stuck
  after a tap): cards that open a screen (a.card, .dash-tile, Home cards) lift (--shadow-hover; dark mode: no
  shadow, the border lights up, --card-border-hover), planner cards a bit darker + lift, rows (log, sheet, routine,
  race fold, checklist) --hover-bg, buttons / chips / sport tiles / type chips a darker border, RPE buttons an
  inner ring. 23c Home: when the saved workout belongs to one of today's planned sessions, that session's big
  button says "Resume workout" (+ the small Log it button) and the "Workout in progress" row is hidden; the row
  stays for a workout of another session. 23d log form (Rom approved, replaces the 20c look): the chosen sport
  tile and type chip are violet (accent border + light violet tile; filled violet chip) instead of the sport
  colour / black; the sport icon keeps its colour. RPE 9-10 were dark red even when not chosen: new tokens
  --rpe-max-soft-bg / -text (light and dark) make them light like 1-8, the chosen button is filled in its band
  colour (the --rpe-max-* tokens stay for the RPE badges in the log list). 23e log list: a title equal to the
  session type (ignoring capitals) is hidden, like a match title that names the opponent. Kept as decided on
  2026-10-20: column titles inside each week card.
- 2026-10-22: unfinished workout fix (22; no migration). Bug (Rom): Home showed "Workout in progress: Spa30 -
  Explo" and the link said "This session doesn't exist (any more)". Cause: the workout in progress lives in
  localStorage on that device (utils/workout.js) and points to a planned session; removing the session (Remove
  from plan, Replace this week, removing a race routine or a race) or skipping it left the saved workout behind,
  and Home only checked "is there a saved workout?". Fix, utils/savedWorkout.js: workoutState() = none / active
  (session exists and is planned) / orphan (gone, done or skipped; one getPlannedSession; database error =
  active, as before). 22a workout page: an orphan = "This workout's session was removed" (or "already done" /
  "skipped") with "Log it anyway" and "Discard" (asks if sets were ticked); no saved workout for that id = the
  old message. "Log it anyway" = #/log/new/workout: the log form filled in from the workout (day it started,
  sport + type, stored in the workout since 22: older workouts fall back to the last sport used, so check it;
  its name as title; duration from Finish, else the time since it started when under 6 hours, else empty),
  saved as a normal activity (no planned session to tick; the usual auto-link to an open session of that sport
  that day still runs), then the workout is cleared. 22b Home's Today hero and the planner (redrawn with the
  week) show "Workout in progress" only for an active one; an orphan = "Unfinished workout: <name>" row with
  the reason, sets ticked, Log it anyway / Discard. 22c releaseWorkoutOf(ids) before Remove from plan, Replace
  this week, removeRaceRoutine, deleting a race, Mark as skipped (planner) and Skip (Home): nothing ticked ->
  cleared silently; sets ticked -> asks "Discard it too?" (Cancel keeps it for Log it anyway). 22d `a.button`
  (and hero link buttons) never underlined. One-tap Done (utils/quickLog.js) also calls releaseWorkoutOf
  before it marks the session done (same question when sets are ticked; kept -> the row says "already done").
- 2026-10-22: change what a planned session is (21; no migration). Rom: he often plans "just running"
  before knowing the session and didn't want to add a new one and remove the old one. utils/changeSession.js:
  chooseFromCatalogue(session) = sheet of that sport's catalogue sessions (not archived) + "Another sport…"
  (sport step, then that sport's sessions, ← Back) -> updatePlannedSession(template_id, sport, session_type,
  title null, details null); clearSession(session) = back to "just <sport>" (template_id, session_type, title,
  details null; a custom session is asked first, its content would be lost). Both keep the day, position,
  status and notes, redraw (warnings + planned hours update, a new warning pops like after a move) and show
  a toast with Undo that puts the previous values back exactly. Only planned sessions, never race-routine
  ones (source race_routine / race_id: the routine relies on them). Planner session menu: "Choose from the
  catalogue · N <sport> sessions" (first row; only when that sport has catalogue sessions) and "Clear the
  session (just <sport>)" (catalogue and custom sessions). Home's Today hero: a "just a sport" session gets a
  small "Choose session" button (same picker; Home redraws, also after Undo, only if Home is still shown).
  The sport / session sheets of the planner's "+" moved to changeSession.js (pickSport, pickFromSport) so
  both pickers look the same.
- 2026-10-22: design round 3 (20; no migration). Rom approved the canvas mock-ups (planner week, session
  menu, log form, block page, Me) and asked for everything at once on the draft.
  20a planner (views/planner.js): the top bar has an optional action slot and back link (utils/topbar.js,
  index.html topbar-left / topbar-right; main.js clears both before every screen; on a laptop the action
  sits next to the logo because the tabs use the right). Planner "⋯" = Copy last week, Save / apply a week
  template, Session catalogue, Manage week templates (month view: catalogue + templates); the old top menu
  and bottom buttons are gone. One-row header (‹ This week + "19 – 25 Oct" › + Week | Month; the switch
  drops below on < 360px), stat strip (done / planned, hours done / planned = plan.js plannedSeconds, moved
  there from dashboard.js; warnings count, tap = scroll to the first chip), block + Week review links. Day
  header = short day + date, "Today" pill, a load tag from rules.js dayLoadTag (heaviest category of the
  day: Heavy legs / Easy / Upper body; only "other" sessions = no tag; nothing = Rest; cool colours, never
  green / amber / red). Warnings: rules.js adds `short` to each warning ("Heavy legs Thu → Fri"); a warning
  about two days of the shown week in a row = one amber chip BETWEEN the two day cards (laptop: inside the
  later day, the 7 columns leave no gap), others = a chip inside their day; tap = full message (+ mute for
  habit rules; race rules show the message only). Today's planned session gets a "Log it" pill and, with a
  recipe, a round play button (Start workout) on the card (laptop: both span the card, "Log it" without icon). Skipped = greyed, dashed, "Skipped" (no strikethrough, no red ✕).
  20b session sheet: openSheet takes `badge` + `subtitle` (sheet.js) and sheetRowHtml (quiet rows). Header =
  sport badge, name, day · type; a numbers row; ONE main action (planned with a recipe: Start / Resume
  workout + Done and Log it side by side; "just a sport": Log it; done: Open the logged activity; skipped:
  Not skipped after all), then rows: Link to what you logged that day ("just a sport", only when there is
  one), Start with the timer, Move or swap day (asks which), Edit the recipe / Edit this session / Add
  details, Add to my catalogue, Open the race, Mark as skipped / Not done, Remove from plan (red). Exercises
  folded under "N exercises". ONE-TAP DONE (Rom's decision, 2026-10-22): "Done, no log" is removed
  everywhere because a session ticked without a log was missing from the load, stats and block totals.
  utils/quickLog.js doneInOneTap: something of that sport already logged that day and not linked -> link it
  (asks if several); else a planned duration (recipe target) -> creates the activity (date, sport, type,
  recipe name as title, duration, target km for distance sports, the usual shoe by surface, no RPE), links
  it, toast "Logged: <name> · 50:00" with Undo (deletes the activity, session back to planned); no planned
  duration or a match -> the log form, pre-filled. Same on Home's "Did you do it?" tick. suggestedShoe moved
  to quickLog.js (the log form imports it).
  20c log form (views/logForm.js): body.is-form on log/new and log/<id> hides the tab bar on a phone
  (laptop keeps the tabs in the top bar); top bar "Cancel" = the screen you came from (topbar.js
  previousScreen) and the title "New activity" / "Edit activity". When = Today / Yesterday / Other day
  chips (the date box only shows for another day). Sport = 3 × 2 tiles (radio inputs, icon in the sport
  colour); Type = chips (radio), first 5 + "More…" for long lists (running), "Just a run (no type)" kept.
  Numbers card: big duration (one-line hint), distance + D+ side by side, stairs, live pace / speed; the
  card hides for a football match (the match card has the minutes). RPE = 10 colour buttons cool to warm
  with "5 · Moderate" on the right (5 per row under 360px). Shoes / Title / Notes folded into rows that show
  their value. Save pinned at the bottom (safe area); Delete as a red text button above it.
  20d consistency: routes' back(params) in main.js = "‹ Me / Plan / Races / Blocks / Shoes / Catalogue" in
  the top bar instead of the logo on every screen inside another one (in-page back links removed). Edit in
  the top bar on the block and race pages (the race page's Edit pill is gone). Global `a { color: accent }`
  (no browser-default blue). Block page (views/blocks.js): summary first (Current / Upcoming / Past pill,
  dates, name, one segment per week, goal, recap, "Write the recap" when it just ended), stats in the
  number font, sessions per sport as one bar in the sport colours + legend, races and week notes as rows;
  the form opens with Edit (Cancel = back to the summary); a new block opens on the form. Number style on
  shoe km and the blocks list. Settings has no numbers worth styling (left as is).
  20e Me (views/me.js): dark header glued to the top bar (initial avatar, name = the account's display name
  if it has one, else the email before the @ with a capital; no new column; "Hybrid athlete"), this year's
  km run / sessions / hours; Personal bests 5k / 10k / Half / Marathon (best of typed records and runs,
  same rule as Body; "≈" for a scaled run; "—" when none); tiles: Body & goals (weight + progress bar to
  the goal), Shoes (Home's tile: most worn pair, amber when worn), Training blocks (current block week x of
  y, else the next one), Season (Home's tile; dashboard.js exports drawFootball / drawShoes); Settings row +
  gear in the top bar. Checked light / dark, 320px and laptop.
- 2026-10-21: race page redesign (19, views/races.js; no migration). Rom approved three canvas mock-ups
  (upcoming / past with result / past without result). 19a raceState(): upcoming (date from today, registered /
  to register / potential) = dark block like Home's race mode (status pill, date · place, name, countdown
  "N days to go" / "Race day!", km / D+ / goal / goal pace, the race's block as one segment per week while it
  runs, else "Part of <block>"); past (finished or date passed) with a result = white card, result big in
  the accent, "↑ m:ss under goal" green or "m:ss over goal" grey (never red), km / D+ / pace; idea (no date) =
  white card + "Set a date" (opens Edit on the date box); cancelled = greyed + struck. "Your run" = activities
  linked to the race (race_id, tap -> log). Notes shown as text (line breaks kept). A past race folds its
  block and checklist into one-line rows (checklist opens in place); routine + checklist cards only for
  races not past. 19b the details form (all fields as before) opens with the Edit pill; Cancel / Save go
  back to the summary (date change still moves / removes the routine), Delete stays in the form; a new race
  opens straight on the form. 19c routine planned = one row per day (activation jog, Full rest with a check
  that nothing else is planned that day, Race day with a flag), each opening that week in the planner, and
  "In your plan" when complete; not planned = the explanation + the button, as before; "Remove the routine"
  is a small link. Checklist = count + green bar, 48px rows (tap anywhere to tick), the remove buttons only
  after "Edit list" (no accidental deletes), "Untick all" a small link, + button to add. 19d a past race
  without a result (date passed or finished, not cancelled) gets "Add your result": the run found in the log
  (one linked to the race, else a run on race day: a "race" session first, then the closest distance) with
  "Use this" (saves its time as the result, marks the race finished, links the run to the race), or type a
  time + Save (does NOT link the found run: it may not be this race). If the time beats a PB typed in Body &
  goals for the same distance (within 2 %), a ticked box "Save it as your new PB too" updates that PB (time,
  date, race name). "I didn't run it" = status cancelled (asked first). storage.js: listRaceActivities,
  listRunsOn, linkActivityToRace (only sets race_id). 19e checked light / dark, 320px and laptop (summary or
  form left, routine + checklist right; a past race = one centred column).
- 2026-10-21: workout mode redesign (18, views/workout.js; no migration). Rom approved two canvas mock-ups
  (lifting / resting). 18a "Now" card = the exercise you're on: the one you tapped (workout.currentIndex,
  saved with the workout), else the next one with a set left; a circuit goes round by round (first exercise
  with the fewest ticks). Reps (or time) and kg in the stat font, 48px set circles (done = filled accent +
  check with a short pop, next = accent ring; tap a circle to tick / untick), one 64px "Set N done" button
  (timed exercise: "Start 45 s · set N", the 14a countdown), hint "Rest 90 s starts when you tap". When its
  sets are done it moves on by itself; all done = a "All N sets done" card with Finish (the bottom Finish
  hides then). ✎ (edit / remove) is on the Now card only: tap a row to make it current, then edit.
  18b "Up next" rows (name, sets × reps · kg, progress dots, timer icon if timed) and "Done" rows (greyed,
  green check); tap = make it current (also to fix a done one). 18c dark strip at the top of the screen:
  ‹ Plan, elapsed time, sets done N / total + thin bar, chips "Rest 90 s ▾" (sheet: Off / 1 min / 90 s /
  2 min / 3 min / Custom…, still remembered per device) and "Screen stays on"; the description / targets
  in one small line. main.js hides the tab bar on the workout route only (phone and laptop) and sets
  body.is-workout. 18d bar pinned at the bottom (safe-area aware): rest countdown + filling bar, "+15 s",
  Skip, "Next: <exercise> · set N"; a timed set uses the same bar (Get ready / set N, Stop). While resting
  the "Set done" button turns outline but still works (tap early). The rest is now saved with the workout
  (workout.rest = { endsAt, totalS }), so it carries on after a reload. Wake lock: on by default for each
  workout (workout.keepAwake), the chip turns it off / on, asked again when the app comes back; the chip is
  hidden where the browser has no wake lock and says "Screen lock: not available" if the phone refuses.
  iPhone home-screen apps may not honour it: Rom checks it on his phone. No vibration on iPhone (Safari has
  no vibrate), so the feedback is visual (+ the existing beeps); elsewhere a buzz only after a tap on the
  page (browsers refuse it otherwise). 18e checked in light / dark, 320px and laptop (workout column 560px).
- 2026-10-21: design round 2 (17), after Claude's sports-designer review and canvas mock-ups. Rom's
  choices: Home A (Today first) on normal days, Home B (race first) in the last 3 weeks (21 days) before
  a race, REGISTERED races only (not "to register"); line icons in the sport badges too (no emoji left);
  training load keeps a "planned hours" ghost bar for this week; the number font is self-hosted in the
  app (works offline, no Google Fonts / GDPR issue).
  17a line icons: every emoji / pictograph used as decoration is now a line icon (Lucide family, open
  source, inline SVG: no library loaded). js/utils/icons.js = ICONS (name -> drawing) + icon(name,
  { label, className }); icons take the text colour (currentColor), so dark mode and sport colours work
  by themselves; classes is-ok / is-error / is-muted = green / red / grey. rules.js SPORTS `icon` is now
  an icon NAME (footprints, football, dumbbell, bike, waves, stairs); sportIcon(key) returns the SVG.
  The tab bar (index.html) has the same drawings written out (inactive 1.75 stroke, active 2.25).
  Log and catalogue rows use the sport badge (sport-coloured circle) like the planner. Places that are
  plain text, not HTML (dropdown options, toasts, status messages, sheet titles) simply drop the emoji.
  Typographic arrows (→ ← ↑ ↓ › ‹) stay as text.
  17b number style: Barlow Condensed 600 / 700 (latin woff2, SIL OFL, fonts/OFL.txt) stored in fonts/,
  @font-face in style.css, token --font-num. `.num` = stat font, tabular digits; `.unit` = small grey unit
  in the normal font. format.js numHtml(value, unit) builds both ("19.5 km" splits by itself) and
  rpeLevel(rpe) gives the RPE band (low 1–3 / mid 4–6 / high 7–8 / max 9–10, --rpe-* tokens, cool to warm,
  never green / amber / red). Log list (phone): title, date, then a row of numbers (distance, time, pace,
  D+; a match: minutes played, goals, assists; "vs opponent" line kept); laptop table cells use .num.
  Stat font also on stats / block stat grids (.stat-grid strong), race countdown and result, weight, PBs,
  workout timer and weights. Planner meta lines only get tabular digits (small grey text, kept quiet).
  17c Home A (dashboard.js): order = Today hero (violet, --hero-* tokens; big "Start workout" when the
  session has a recipe + a labelled outlined "Log it" next to it; "Log it" when it's "just a sport" + a small
  play icon button; rest-day
  state; workout-in-progress resume row) with "Did you do it?" rows inside it -> review nudge + load notes
  -> next race (big countdown, km / D+ / goal, block as one segment per week, checklist bar) -> this week
  (N / M done, day strip, ALL warnings as one amber line -> planner) -> training load (done hours, planned
  hours = target time of every session not cancelled, a done one without target counts with its logged
  time, shown as a dashed ghost column behind this week's column; hint for sessions without a duration)
  -> 2-column tiles (block only if the race card doesn't show it, weight, season, most worn shoe, 10k best
  from the manual PBs). No more violet top line on cards. Phone: the two columns are display: contents and
  CSS `order` sets the sequence; laptop (>= 900px): left hero / notes / week / load, right race / tiles.
  17d race mode: rules.js HOME_RULES.raceModeDays = 21 + isRaceMode(race, today) (registered races only,
  race day included). drawRace puts class "race-mode" on .dashboard: the race becomes a dark block glued
  to the top bar (--race-mode-* tokens; huge countdown, km / D+ / goal, block weeks, checklist N/M, a
  "Race mode" tag), the Today hero turns into a white card with a violet button (the --hero-* tokens are
  overridden), and a status strip (week N/M, load done / planned, warnings count -> planner) comes next;
  then notes, tiles, week, load. A "to register" race still shows the normal race card.
  17e polish: dark mode checked (hero #4c1d95, race block #241d38 so it stands out from the dark page,
  load chart past weeks --load-past instead of a see-through violet); laptop (>= 1000px): the tab bar sits
  on the right of the top bar instead of floating at the bottom (1000–1199px: icons only, labels still
  read out); toast moves down accordingly. Checked at 320px wide (Home A / B, log, planner).
- 2026-10-21: planner "+" = two short steps (Rom: the one long list was too long): 1) pick the sport
  (with "· N in catalogue"; ✏️ Custom session below), 2) "Just <sport> (no recipe)" + that sport's
  catalogue sessions + ← Back. A sport with nothing in the catalogue skips step 2 (adds "just a sport").
  planner.js pickSessionToAdd; no migration.
- 2026-10-21: SWITCH DAY (13d) done. From now on the app is the source of truth; Notion "Sport HQ2" is a
  read-only archive (nothing new is logged there). Order: JSON backup -> big clean
  (tools/switch-day/1-preview.sql then 2-clean.sql: deleted 6 app-created activities + 1 match card and 14
  planned sessions; also covers planned weeks + reviews, week templates, app-created races / shoes / blocks,
  muted warnings, all 0 that day) -> final Notion import (563 activities, 29 races, 8 blocks, 6 shoes; the
  race missing since an earlier re-import came back; 2 empty Notion run pages skipped; 3 races without a
  Notion status came in as "idea") -> match cards for the 7 matches of the 2026-27 season (Notion "Les
  Patrons" has no dates: Rom gave them in date order; minutes played also set as the activity duration;
  one-off SQL kept in the gitignored data/ folder) -> phone check OK. KEPT: catalogue (21 sessions),
  weigh-ins and PBs (both empty that day). Planner NOT imported (as decided 2026-10-12): Rom planned the
  current week by hand. DO NOT re-run the Notion import any more: it would overwrite the app's edits to
  imported rows (title, notes, duration incl. the match durations, shoe / race links) with Notion's values.
  Supabase's "Run and enable RLS?" prompt (shown when a script creates a table, here the import's temp
  table): answer "Run without RLS" for temp tables; real tables already have RLS.
  Same day: durations filled in by SQL for the 19 activities without one since 2026-08-31 (Rom's values:
  football team training 1h10; gym 30 min, 15 min on 7 Sep and 21 Sep), so the training load counts them.
  Then the same for ALL older activities without one (114, Rom's values): team training 1h10, match 70 min
  (2025-26 matches have no match card), futsal 50 min, morning routine 5 min, other gym 30 min, stair
  stepper 30 min. Since then every activity has a duration.
  The log form now requires a duration for every activity, edits included (the exception for imported
  activities without one is gone). Only a match with 0 minutes played (bench) still saves no duration.
- 2026-10-20: 16c–16g (Claude's calls after the test round; Rom tests them together). MIGRATION
  20261020000001_reviews_and_muted_warnings.sql (additive: planned_weeks.review_notes + reviewed_at,
  settings.muted_warnings jsonb) applied by Rom in the SQL Editor on 2026-10-21 (without it the rest of
  the app still works: muted list reads as empty, saving a review / mute shows the error).
  (c) Races (registered / to register, listRacesBetween) show on their planner day as a dashed 🏁 card
  (link to the race) and 🏁 in the month, until the race routine puts a race-day session there. They
  count for the rules (calendarItems(sessions, activities, races)); new rule race_day_clash = anything
  else planned on race day. (d) Home "📋 Did you do it?" = sessions still "planned" in the last 7 days
  (max 5 shown): ✅ (done, no log) / ✍️ Log / Skipped (= cancelled). Planner: a past open session gets a
  dashed amber line + "Missed?". (e) Home shows only warnings about today or later. Warnings of rules
  with canMute (heavy legs back to back, explosivity + intervals; not race rules) are buttons in the
  planner: "🔕 This is my normal pattern" stores the warning TEXT in settings.muted_warnings (the text
  has weekdays + session types, no dates, so it mutes the same pattern every week); muted = greyed in
  the planner, not counted, not popped up, not on Home; Settings lists them with "Warn me again".
  (f) LOAD_RULES + checkLoad in rules.js, utils/load.js: "usual week" = average sessions / hours of
  the 4 weeks before (for a future week: before this week). Big jump = sessions (or hours already
  logged) > 1.3 × usual. Race week (a race in the week): sessions before race day > 70% of usual ->
  "about N or fewer". Shown on Home's Training load card and as a 📈 banner in the planner week.
  (g) Week review #/review/<monday> (views/review.js): plan vs done (skipped, never ticked), logged
  numbers, football, weight vs the week before, note "How did it go?" saved on planned_weeks. Home
  nudge on Sunday (this week) and Monday / Tuesday (last week) until reviewed; planner link
  "📝 Week review" for this and past weeks; a block page lists its week notes (for the recap).
- 2026-10-20: small fixes (16b): formatDayLabel adds the year when it isn't this year ("Sat 1 Nov
  2025"); durations also accept ' and " (44'30); decimal boxes (log distance, catalogue kg and target
  km) are text boxes read by parseDecimal ("11,2" = 11.2; type="number" can refuse the iPhone comma);
  totals of time use formatHours ("6h55", "103h40": log week totals, Stats, block page; one session
  keeps 52:30); a match row hides its title when it already names the opponent; a 2-day warning shows
  once, on its later day of the week. Copy last week / apply a template on a non-empty week: sheet
  "Replace this week" (removes sessions not done and not from a race routine) or "Add on top" (was a
  browser confirm). Race-routine sessions are never copied to another week nor saved in a template.
- 2026-10-20: data fixes (16a): deleting a logged activity puts its planned session back to "planned"
  (it was left "done" with nothing behind it); changing a linked activity's date moves its planned
  session to that day too (toast says so); "Swap day" leaves done sessions on their day; the shoe
  pre-selected for a new run comes from the DATABASE (listRecentShoeIds), not localStorage (a new
  phone / the home-screen app used to save runs with no shoe), and is picked BY SURFACE (Rom's choice):
  session types in SHOE_RULES.trailSessionTypes (trail) -> your last trail pair, others -> your last
  road pair (fallback: last pair used). It follows the session type until you pick a shoe by hand.
- 2026-10-20: Log list: sport filter = chips (All sports + each sport, same look as Stats), filtered in
  the database (listActivities({ sport })) so "Load more" pages stay 30 sessions of that sport; choice
  remembered per device (localStorage "sporthq3.logSport", separate from the Stats filter); week totals
  count only that sport. Laptop: column titles are the first row INSIDE each week card (they used to
  float above "This week" and looked like a second week label); chips left + "+ Add activity" right on
  one line (.log-toolbar). Phone: button above, chips scroll sideways. Week total hides the time when
  no session has a duration (was "0:00").
- 2026-10-19: phone feedback round 2 (15): (a) Home "Training load" card (after This week, opens Stats):
  hours this week vs average of the 4 weeks before, sessions, km run, D+, avg RPE, columns of hours per
  week for the last 8 weeks (this week in violet). Hours = logged activities' durations (a match = minutes
  played); sessions without a duration are left out and counted in a hint. (b) One colour per sport
  (--sport-running … tokens in style.css, never green/amber/red/violet): Rom chose "A, subtle" = the icon
  sits on a soft circle in the sport colour (utils/plan.js sportBadge), the card's left line still shows
  the status; same badges in the month view and on Home's week strip. (c) A planned "just a sport"
  session (no recipe, no details: isPlainSession) gets "✏️ Add details" -> #/custom/<id> pre-filled
  (name = the session's name); saving makes it a custom session (title cleared so the typed name shows).
- 2026-10-16: the SportHQ3 logo (top left) is a link to Home, on phone and laptop. Home: a tap anywhere
  on a card opens that card's screen (same as its title); links and buttons inside a card keep their job.
- 2026-10-16: phone fixes: date boxes no longer stick out of the card on iPhone (Safari ignores
  width: 100% on date inputs; fixed with appearance: none + min-width: 0 for every date box); the log's
  duration hint now says ":", "," and "." all work between the numbers (parsing already accepted them).
- 2026-10-16: laptop planner: the 7 day frames are all the same size (the tallest day sets the
  height for the whole week); month view: every week row the same height.
- 2026-10-16: workout + planner feedback (14, from Rom's first days on the phone):
  14a timed sets: an exercise whose "Reps / time" is a time ("45s", "1:00", "1 min", "1min30", "2'30";
  bare "m" is NOT minutes: 20m = metres) gets a "▶ Start 45 s · set 2" button: 3 s "get ready", one
  beep = go, at 0 three beeps, the set ticks itself, then the rest timer starts (if on). Stop = no tick.
  The countdown lives in the saved workout, so it survives a reload / locked phone (no beep while locked).
  14b during a workout: ✎ on each exercise = name, sets, reps/time, kg, or remove; "+ Add an exercise";
  circuits: ✎ next to the rounds. Ticks already done are kept when sets change. At the end, if anything
  differs from the recipe: one sheet listing the changes ("Squat: 3 → 4 sets, 25 kg → 30 kg", "+ Lunges",
  "− Crunch (removed)") -> "Update the recipe" replaces the recipe's exercises (and rounds) with today's
  version (whole list, not line by line), or "Only today". The done session's photo = what was really done.
  14c custom sessions: Plan -> + -> "Custom session" (#/custom/new/<date>, same editor as the catalogue,
  option "Also add it to my catalogue"). Stored on the planned session itself: template_id null, details =
  the content + custom: true (no migration). Card shows "custom"; menu: Edit this session (#/custom/<id>),
  Add to my catalogue (planned -> follows the new recipe; done -> keeps its photo, gets the link).
  "Not done" keeps a custom session's content; Copy last week copies it; a week template only keeps its
  sport (warning when saving). Finishing a workout on a session without a recipe (custom, or "just a sport"
  where you added exercises) offers "Add it to your catalogue?" with today's version.
- 2026-10-14: Stats page (Log tab -> List | Stats, #/log/stats). Filters: period (week, month, year,
  last 12 months, all time) + sport (all or one), remembered per device. Cards: Overview (sessions,
  per week, time, km or D+, avg RPE, sessions per sport), Year to date vs same day last year, Volume
  bar chart (per week up to ~3 months, per month up to 3 years, else per year; km for sports with a
  distance, running km when "all", sessions otherwise; 80 km/month "Min" line on monthly running =
  Sport HQ2's chart), Running (km, per week, avg pace, longest run, most D+), Football (matches,
  minutes / goals / assists from match cards), sessions by type, Consistency (plan vs done %, streak
  of weeks with 3+ sessions, busiest week), Weight change. Rules in STATS_RULES (rules.js); maths in
  utils/stats.js; chart in utils/barChart.js (SVG). Pace zones (Sport HQ2 running page, VMA 15.5)
  kept as an idea for later. CSS: never name a chart shape ".bar" (the shoe progress bar style).
- 2026-10-14: race cards differ per group: Upcoming = violet left line, big countdown, date + distance,
  goal + pace, checklist progress (listRaces brings checklist done flags); Ideas = dashed, no shadow,
  💡, name + date/distance only; Past = big result time + pace; cancelled / never run = greyed + struck.
  Cards are the same size WITHIN a group (grid-auto-rows: 1fr), groups may differ. Race page on laptop:
  header across the top, details form left (fields in 2 columns), routine + checklist sidebar right.
  Training blocks: same rule (same size within Current / Upcoming / Past); current block = violet left line.
- 2026-10-14: laptop + polish round (Rom's feedback): Home "This week" strip shows only the sport
  icons per day (done day = light green background; utils/plan.js daySummary, also used by the month).
  Plan: Week | Month switch (#/planner/month/YYYY-MM; last view remembered per device); month = calendar
  with sport icons, tap a day -> its week. Laptop: catalogue / templates links below the calendar
  (phone: still on top). Laptop (>= 1000px): Log = table (date, session, time, distance, pace, RPE);
  Races, Blocks, Shoes = card grids (.wide-page + .card-grid); Body = weight + PBs left, chart right.
  Me = menu (Body & goals, Shoes, Training blocks, Settings); Settings (#/settings) = account,
  password, backup (moved out of Me; not a 6th tab, the tab bar stays at 5).
- 2026-10-14: accent = VIOLET (#6d28d9 / #7c3aed lines / #a78bfa brand + dark mode). Orange felt too
  "Strava". Rom's end goal is one HQ hub hosting all his HQs (sport, work, personal) with the SAME
  style and one accent per HQ: hub = ink (black & white), Sport = violet (deep purple since 2026-10-25), Work = blue, Personal =
  raspberry. Green / amber / red are reserved for done / warning / error in every HQ, so no HQ uses
  them as accent. (If Work HQ uses QED's teal + green later, its green clashes with "done".) Later:
  move the shared style into one stylesheet the HQs share, each HQ setting only --accent tokens.
- 2026-10-14: design pass (13c). Rom compared mock-ups (A Clean, B Night run, C Coach) and chose
  "A + C, orange": light cards lifted by a soft shadow (dark mode: thin borders instead), charcoal top
  bar (#1c1917) with orange brand, small grey UPPERCASE labels on dashboard cards and list sections,
  a 3px orange line on top of dashboard cards, a 4px left line on planner sessions (orange = planned,
  green = done, dashed = extra). Green was rejected: it clashed with "done = green". All colours are
  tokens in style.css (:root + dark mode). Laptop Home = 2 ordered columns: left "now" (Today, This
  week, Warnings), right overview (race, block, weight, football, shoes). Polish: laptop planner
  "+" next to the day name, weigh-in Save button sized, catalogue hides a type equal to the name,
  "Past ..." sections styled like the others; theme-color / manifest updated to the charcoal bar.
- 2026-10-14: drag and drop (13b): utils/dragDrop.js on pointer events (mouse and finger alike).
  Mouse: press + move 8px. Finger: hold 450 ms (a quick swipe still scrolls, a tap still opens the
  menu); page scrolling is blocked while dragging and the page auto-scrolls near the screen edges.
  Drop on another day of the shown week = move (added at the end of that day); rule warnings pop up as
  usual. Done sessions can't be dragged. Move / Swap buttons stay. Window listeners only live during a
  press (the planner redraws on every week change).
- 2026-10-14: JSON export (13a): Me -> Backup -> "Export my data" downloads sporthq3-backup-<date>.json
  with every row of the 14 tables (RLS = only your rows), paged by 1000, plus counts. "Last export"
  is remembered per device (localStorage), nudge after 30 days. No import in v1 (restore = SQL by hand).
- 2026-10-14: dashboard (12): Home = cards that each load on their own (one failing card shows its
  error, the rest still work), each title opens the full screen: Today (planned sessions with Start /
  Log, workout-in-progress banner, "rest day"), This week (done of planned, 7-day strip, running km),
  Warnings (hidden when none), Next race (registered / to register: countdown, checklist progress),
  Current block (week x of y), Weight (latest, goal %, sparkline of the trend), Football season
  (FOOTBALL_SEASON in rules.js = 1 Aug -> 15 Apr; between seasons the last one is shown as finished;
  matches = football match activities, minutes/goals/assists from match cards only), Shoes in use.
  Phone: one column; 2 columns from 700px, 3 from 1100px.
- 2026-10-14: body & goals (11): Me -> Body & goals (#/body). Weight: quick weigh-in (comma ok, one
  per day: same date = replace, via upsert), goal = settings start/target weight (start defaults to the
  first weigh-in), progress "−x kg of −y kg · z%". Chart = hand-made SVG (no library): weigh-in dots,
  trend line = average of the last WEIGHT_TREND_POINTS (4) weigh-ins (computed on all data), dashed
  target, tap/hover tooltip, range 3m/6m/1y/All (remembered); weigh-in list (delete) under the chart.
  PBs (PB_DISTANCES in rules.js: 5k, 10k, half, marathon): automatic from runs = a run counts if its
  distance is between d and d × 1.05; within 50 m it shows its real time, longer ones are scaled by
  pace and shown with "≈" (Rom chose this over strict matching). Manual records (personal_bests) win
  when faster. No migration.
- 2026-10-14: training blocks (10): Me -> Training blocks (#/blocks). List = Current (week x / y, days
  left, progress bar), Upcoming, Past (recap reminder only during the 14 days after a block ends, not for older blocks). Block page = stats computed from the
  log for the period (current block: up to today): sessions (+/week), running km (+/week), D+, total
  time (a minimum when some sessions have no duration), sessions per sport; its races; then the form
  (name, start, end, goal, recap). Overlapping blocks: warning on save, never blocked. Deleting a block
  keeps its races (link set to null). Planner shows "📘 <block> · week x / y" for the week shown.
- 2026-10-14: races (9): Races tab = Upcoming (date >= today + to register/registered, countdown),
  Ideas (no date or idea/potential), Past (finished/cancelled/date passed). Race page = routine card +
  checklist card first, details form below (goal/result time with live pace, training block picker;
  a registered race needs a date). Checklist per race: starter list (STARTER_CHECKLIST in rules.js) or
  "copy from my last race", tick / add / remove / untick all. Race routine = button "Add race routine
  to my planner" (sessions carry race_id, source race_routine); moving the race date moves the open
  routine sessions, removing the date removes them, deleting the race deletes them (cascade). The
  planner's race session links back to the race; once logged, "Use my logged time as result" sets the
  result + finished. Only ONE toast at a time: combine messages into one (a second hides the first).
- 2026-10-14: cache fix. Browsers kept old copies of some modules (planner stuck on "Loading…" when a
  new planner.js met an old rules.js; Safari's hard reload is Cmd+Option+R, not Cmd+Shift+R). Fix:
  every local import / index.html reference carries `?v=<version>`, stamped by tools/bump-version.mjs
  before each PR (one version for all files; a file imported with two versions would load twice).
  Local dev uses serve.py (Cache-Control: no-store).
- 2026-10-14: rule warnings (8): TRAINING_RULES in rules.js (data + check functions), checked by
  checkTrainingRules(items). Items = planned sessions not cancelled (a done+linked one counts as the
  logged activity) + unlinked logged activities (utils/plan.js calendarItems). The planner loads one
  extra day on each side so Sunday -> next Monday is checked. Warnings show on each day involved +
  count in the week summary; a NEW warning after an add/move/swap pops up as a toast. Warn only, never
  block. Sessions without a type ("just a sport") count as other, so they never trigger warnings.
- 2026-10-14: workout mode (7d): planner -> session -> Start workout (#/workout/<id>). Timer from the
  clock, one tick box per set (per round for circuits), weight editable on the spot (text box, comma
  ok), optional rest timer (Off/1/1.5/2/3 min or Custom: "45" = seconds, "1:15", 5 s-15 min; remembered; beeps + vibrates where allowed; no beep
  while the phone is locked), keep-screen-awake where supported. Progress lives in localStorage on
  that phone (one workout at a time). Finish -> log form pre-filled (duration from timer); saving it
  marks the session done with a snapshot (weights used, done_sets/total_sets) and, if weights
  changed, asks "update the recipe?" (matched by position + name). No migration.
- 2026-10-13: week templates (7c): made from a real week (Plan -> 📋 Templates -> Save this week;
  cancelled sessions left out; same name = replace after asking). Apply = add on top of the week
  (ask first if not empty, never deletes). No template editor: apply, adjust, save again.
  Plan -> Week templates lists them (view, rename, delete). Deleting a recipe removes it from
  templates (cascade); archiving doesn't. No migration needed.
- 2026-10-13: test freely in the real database until switch day. Switch day = "big clean": delete
  app-created test rows (activities without notion_id, planned sessions, races without notion_id +
  their checklists, week templates if Rom wants), KEEP the catalogue and match cards, then run the
  final Notion re-import. (A re-import alone never removes app-created rows.) Until switch day, real
  races are still added in Notion (an app-created race would be deleted by the big clean).
- 2026-10-13: planner (7b): week view (7 columns on laptop), + per day (quick sport or catalogue
  recipe), tap a session for Done / Not done / Cancel / Move / Swap day / Edit recipe / Remove.
  Done = link to an activity of that day, "Log it now" (pre-filled form, linked on save) or just tick.
  Logging a new activity auto-links to an open session of the same sport that day (Undo; ask if 2+).
  Unplanned activities show as dashed "extra" cards. "Copy last week" copies sessions as fresh
  planned ones (no links, no frozen details, cancelled ones come back as planned).
- 2026-10-13: no A/B weeks, no rotation, no auto-filled weeks. Order: planner first (7b, incl.
  "copy last week"), then week templates (7c) built from real weeks ("save this week as template",
  "apply template"). settings.week_rotation stays unused for now.
- 2026-10-13: one responsive app for phone AND laptop (no separate versions). New screens are built
  laptop-aware from now on (planner: 7 day columns on wide screens); a global design pass happens in
  step 13. Colours/fonts/spacing stay centralised as CSS variables in style.css.
- 2026-10-13: planner details: auto-link when an activity is logged on a day with an open planned
  session of the same sport (Undo offered; ask if 2 candidates). Session type is optional everywhere
  ("just a run" = category other); planner offers quick-add per sport without a recipe. Catalogue
  pre-filled from the Notion session templates (gym ones with exercises; running ones name only;
  "Gym" dropped as duplicate; "Lower body training" = leg explosivity). Exercise line = name, sets,
  reps-or-time (text), weight kg, note; a recipe can have `rounds` (circuits). Workout mode (7d):
  Start -> tick sets with a timer, change weights on the spot (offer to update the catalogue),
  Finish -> creates the activity, marks the session done and freezes what was done. One migration
  (20261013000001_planner.sql) covers all of step 7.
- 2026-10-13: planner redesign (Rom): a **session catalogue** (reusable sessions with details: gym =
  exercises with sets x reps x weight; others = description + optional targets) and **week templates**
  built from catalogue sessions (several menus, e.g. Normal / Race / Holiday; A/B alternation replaces the
  hardcoded Thu/Fri swap). The default week moves from rules.js into editable data; training *rules*
  stay in rules.js. Planned sessions POINT to a catalogue session, so editing it (25 kg -> 30 kg)
  updates every not-yet-done session. When a session is marked done, its details are FROZEN (snapshot)
  so history stays true.
- 2026-10-12: import details (see tools/notion-import/README.md): session types guessed from names
  (Notion has no type field), Notion name kept as activity `title` (now shown and editable in the app);
  football comes from planner sessions marked Done (no duration); match stats not imported (no date);
  planner history not imported; race ideas without a date are allowed (race_date nullable).
  A re-import never overwrites session_type, rpe or match cards. Imported gym/football activities
  can be saved without a duration.
- 2026-10-12: Notion import moved to step 6 (right after shoes). It must be re-runnable: imported rows
  carry their Notion page id (new `notion_id` column, additive migration); a re-import adds new, updates
  changed and removes deleted Notion rows, never touching rows created in the app. Until switch day,
  Notion is the source of truth (log real sessions there; the app is for testing). Import = generated
  SQL file pasted into the SQL Editor (no secret key leaves Supabase).
- 2026-10-12: shoes have no "km before the app" field: the km come from imported runs. Km are
  computed in the browser from linked runs (not stored). Warn at 700 km, replace at 800 (SHOE_RULES in
  rules.js; changed from 600/700 on 2026-10-12). Shoe picker only for running; pre-selects the last pair used; retired pairs hidden.
  Screens that live inside a tab use `tab:` in the routes list (Shoes -> Me tab).
- 2026-10-12: hosting on GitHub Pages (repo is public, Pages already enabled) from `main`.
  Web app manifest + icons for "Add to Home Screen".
- 2026-10-12: login = email + password, magic link as backup. Reason: the iPhone home-screen app
  doesn't share Safari's login and email links always open in Safari. Email codes were rejected
  because editing Supabase's email template requires custom SMTP. Password is set in the app
  (Me -> Password, min 12 characters) after a first login by link.
- 2026-10-12: for a football match the Duration box is hidden; "Minutes played" (required, 0–200) is
  saved as the match card value AND as the activity duration (0 min -> duration empty).
- 2026-10-12: activity log: sports + session types + categories live in rules.js (from the Sport HQ2
  templates; trail and D+ = heavy legs; long run, futsal, morning routine, bike, swim, stairs = other).
  Form shows only the fields a sport uses; hidden fields are saved as null. Duration typed as
  `45:00` / `1:02:30` ("." also works for the iPhone keypad). RPE optional. List: 30 per page, grouped by week.
- 2026-10-12: app shell: single page with a hash router (`#/planner`), bottom tab bar
  Home / Plan / Log / Races / Me (body, shoes, blocks and export live under Me).
  supabase-js pinned to 2.117.2 (jsDelivr `+esm`). Magic link uses the default (implicit) flow so a
  link works in any browser; `shouldCreateUser: false`. Local dev: `python3 serve.py` (since 2026-10-14).
- 2026-10-12: Supabase project `sporthq3` (EU region, free plan). Migrations are applied by pasting the
  file into the dashboard SQL Editor (no CLI for now). Auth: Site URL + redirect `http://localhost:8000`,
  my user created manually, public sign-ups disabled.
- 2026-10-11: race routine vs. existing sessions: a planned match wins. The routine never replaces it;
  the app keeps the match and shows a warning instead.
- 2026-10-11: personal bests are computed automatically from every run whose distance is close to a
  PB distance (window in rules.js); manual PB entries are kept for older records (e.g. 10k 46:00).
- 2026-10-11: v1 scope extended to match Sport HQ2: football match stats, shoes, training blocks,
  all six sports.
- 2026-10-11: project is named SportHQ3; the possible future public product is still called "SportHQ".
- 2026-10-11: project lives in `sporthq3/` inside the `hq` repo (same pattern as `race-calculator/`).
