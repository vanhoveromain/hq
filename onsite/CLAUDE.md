# Onsite HQ — QED on site (run of show + packing list)

## Context
- Owner: Romain (QED). Started 2026-11-26 to replace the Notion "OnsiteHQ" template (Notion stays read-only).
- Goal: an iPad on site showing what happens now / next, ticking tasks as they're done, plus the packing
  list (packed at the office, returned after the event). First real use: Blockchain for Europe Summit 2026
  (setup + 1-2 Dec 2026, Sparks, Rue Ravenstein 60, Brussels).
- QED data is client-confidential: never commit real event data, never log it.

## Decisions (Romain, 2026-11-26)
- Separate app: onsite.ownhq.app (Vercel project root `onsite/`), same hq login, data in QED HQ's Supabase
  project (EU), tables `onsite_*` (migration `qed/supabase/migrations/20261126000001_onsite_hq.sql`, RUN
  2026-11-26). One migrations folder for that database: `qed/supabase/migrations/`.
- Single user now, owner on every run-of-show line so the team can join later.
- Run-of-show line: start time (+ optional end), title, owner, room, notes, speakers + moderators on stage
  (counts only). Two kinds: `programme` (on stage) and `task`; both ticked (`done_at`). Since 2026-11-26
  (Romain: sessions run late) a programme session stays "on stage" until ticked, whatever the clock says.
- Main screen (iPad): big Now / Next cards on top, the day's full timeline below; unticked tasks past their
  time in red.
- Packing list: categories (= boxes) + quantities, Packed + Returned ticks, master material list to pick from
  (seeded from last year's list).
- New event: standard templates, save a past event as a template, link to a QED HQ project — AFTER the
  event (columns `is_template`, `project_id` already exist).
- Offline-proof.
- Scope until the summit (core only): event, packing list, run-of-show editor, Now / Next, offline.

## Stack
- Vanilla HTML / CSS / JS modules, no build step (same as QED HQ). HQ Brand Guidelines tokens, data-hq="qed".
- `js/storage.js` is the only file that talks to the database. Offline first: a copy per account in
  localStorage (`onsite.data.<user id>`), changes made on the copy at once + an outbox
  (`onsite.outbox.<user id>`) sent when online (open, `online` event, every 20 s while waiting, back to the
  app). Ids made in the app (crypto.randomUUID) so offline rows don't duplicate. After sending: full download.
  Last change wins. Refused changes are dropped and the download restores the database's truth.
- Login: hq `auth.js` + QED project session (Unlock screen, like QED HQ). Offline: opens with the last account
  seen on this device (`onsite.lastUser`).
- `sw.js`: keeps the app files (network first, 4 s, then the saved copy), the hq login file and the
  jsdelivr libraries (cache first). The page hands the SW the files loaded before it started. Bump VERSION
  when the SHELL list changes. Never touches supabase.co.
- Rules and lists (owners, rooms, day labels) in `js/rules.js`.

## Build steps
1. Database — migration 20261126000001 (5 tables, RLS, cascades), tested on a local Postgres, RUN 2026-11-26
2. App shell — built 2026-11-26: login + Unlock, offline copy + outbox + sync pill (Connecting / Synced /
   Offline · n waiting / Sync problem; tap = sync now), service worker, icon, Events home (coming up / past,
   "On site now"), event form (name, venue, address, first-last event day, optional setup + teardown day,
   rooms, notes; removing a day with lines warns first), event page with Run of show / Packing list tabs
   (placeholders), delete with Undo. Tested in Chromium with a fake database (create, offline edit, offline
   reload, sync back, delete + Undo)
3. Packing list + master material list — built 2026-11-26: #/materials (top nav "Material list"): grouped by
   box / category in packing order (categoryOrder: smallest position per category; seed positions spaced by 100,
   nextPosition = last of the category + 1), empty -> "Load QED's standard list" (js/seed.js: 47 items from the
   2025 to-bring list, typos fixed, laptop labels = note), edit / remove (archived, Undo). Event tab "Packing list"
   (views/packing.js): empty -> add the whole material list / pick / type an item; meters Packed n/N + Back at the
   office n/N; filters All · To pack · Not back yet; per item two 44 px ticks Packed (packed_at) + Back
   (returned_at); tap the name = edit / delete (Undo); "+ Item" can also add to the material list (ticked by
   default). Event items are copies (material changes don't touch existing lists). main.js resets
   viewEl.onclick on every screen change (a screen's handler leaked into the next one: double pop-ups)
4. Run of show + Now / Next — built 2026-11-26 (views/ros.js, rules in rules.js): #/event/<id>/ros/<day id>, day
   tabs (opens today's day, else the next one). Live (the day itself, Brussels time, or "Preview live" at a chosen
   time): NOW card (programme on stage: start <= now < programmeEnd = its end, else next programme start in the same
   room; "To do now" = unticked tasks started, late in red) + NEXT card (next 4 lines, "in 35 min", tick on tasks),
   red "now" line in the timeline, refresh every 30 s (not while typing / pop-up), Wake Lock while live. Timeline:
   sortLines (time, programme first, position), programme shaded / no tick, late tasks red (end passed, or start
   passed if no end). Filters: kind, owner, room. Tap a line = edit (kind, title, start, end, day, owner, room,
   notes) / delete (Undo). Quick add (Task / Programme, Enter adds, focus stays, same time kept). "Paste lines"
   (parsePastedLines: "09:00 - 09:20 Title", "9.30 Title", Excel tabs start/end/title/owner/room/notes; a line
   without a time goes into the notes of the line above). "Live view" (body.is-live) hides the top bar, event
   header, tabs, quick add. Tested in Chromium with the fake database
   4b. Paste lines: Owner choice (Romain's request, 2026-11-26): applies to lines without an owner column;
   defaults to Romain for tasks, nobody for programme (follows the kind), "— nobody" possible
   4d. Paste lines also reads four-digit times "0800" / "0800 - 0920" (Romain, 2026-11-26), Excel columns too;
   exactly four digits only ("100 chairs" stays text)
   4c. Import from link (Romain, 2026-11-26; option "AI reads the page" chosen over plain text parsing):
   api/programme.js (Vercel Node function, @anthropic-ai/sdk 1.14.0 in onsite/package.json, maxDuration 120 in
   vercel.json, needs ANTHROPIC_API_KEY in Vercel env). Checks the caller's QED Supabase token (/auth/v1/user), SSRF
   guard (https, port 443, no credentials, DNS -> no private / local IPs, every redirect re-checked), 15 s / 4 MB,
   HTML -> visible text + Next.js flight strings + JSON scripts; PDF -> document block. Claude: claude-opus-5-5,
   effort medium, structured output (json_schema: event_name, sessions[date, day_label, start, end, title, room,
   format, notes], warnings), fallbacks "default" (beta server-side-fallback-2026-07-01), refusal / max_tokens
   handled. Prompt: only what the page says, no speaker names (GDPR), leave out off-site side events. App:
   views/importProgramme.js: link -> review (groups per programme day -> event day by date else in order; tick
   boxes; duplicates = same day + time + title unticked; "no room" -> chosen main room; new rooms join the event);
   adds programme lines, Undo. sw.js skips /api/. Quick add keeps typed values when switching Task / Programme.
   Tested: URL guard + page reading on the real blockchain4eu page (Day 2 + breakouts found); review flow with a
   stand-in server. Real Claude call tested by Romain on the preview, then pushed to main 2026-11-26.
   Fix 2026-11-26 (Romain: only Day 1 + Day 2 breakouts imported): readableStrings dropped time strings
   ("09:00 - 09:30" looked like a CSS class list) and one-word titles ("Break"), and de-duplicated repeated
   strings, so Day 2 (only in the page code) had titles without times -> skipped. Now: anything with a time is
   kept, capitalised single words kept, only immediate repeats dropped (19/19 Day 2 times found)
   4e. Speakers + programme ticks (Romain, 2026-11-26; migration 20261126000002, add-only: speakers 0-50 +
   moderators 0-10 columns, drops onsite_ros_items_programme_not_ticked; tested on a local Postgres; RUN in the
   QED project by Romain 2026-11-26, tested on the preview, pushed to main). stageLabel (rules.js): "3 + 1 mod · 4 on stage" /
   "2 speakers" / "1 mod", pill on the timeline, Now / Next cards; edit form fields. stageState (rules.js): per room
   (no room = the room most sessions use), the first unticked started programme line is on stage (overBy = minutes
   past programmeEnd -> red "Running late · n min over"), started ones behind it are "waiting" at the top of Next;
   tick on programme lines too (timeline, Now card, Next card; blue tick, toast "Finished"); "On stage" pill.
   Import: schema + prompt count speakers / moderators (numbers only, never names); review shows them; sessions
   already in the run of show get their counts filled in when they have none (works with nothing else ticked).
   Tested in Chromium (stand-in server): counts, late keynote stays on stage, panel waiting, tick moves it on
LIVE 2026-11-26: merged to main (fast-forward), onsite.ownhq.app serves it. ownhq.app portal card (hq-home/index.html,
   data-hq="onsite", icon hq-home/onsite-hq.svg); hq_access row 'onsite' added in own-hq by Romain 2026-11-26
   HQ switcher (Romain, 2026-11-26): hq-home/switcher.js lists Onsite HQ (id "onsite", symbol = onsite-hq.svg, after
   QED HQ; shown when hq_access has 'onsite'); Onsite HQ's top bar uses <hq-switcher current="onsite"> (loaded from
   HQ_BASE in main.js; offline the plain "Onsite HQ" link stays); "Test version" label moved to .top-row::after
   3b. Material list "Print / PDF" (Romain, 2026-11-30): button next to "+ Item" -> window.print() (print, or
   Save as PDF; iPad: Share > Save to Files). @media print in app.css: no app chrome, black on white, title +
   item count + date, a tick box per item, boxes may split across pages (heading kept with its first item).
   Tested in Chromium (PDF of the standard list: 3 A4 pages)
   Same button on an event's Packing list tab (Romain, 2026-11-30): prints the whole list (filter set back to All),
   event name / dates / venue on top, "Packing list" + packed n/N + back n/N + date, Packed + Back box per item
   (ticks already made printed as ✓). Print .tick: min-height:0 (".back" is also the back link's class, 36 px).
   Tested in Chromium (fake event, 47 items, some ticked: 3 A4 pages)
6. Share link per event (Romain, 2026-11-30: "public link" for BC4EU; scope chosen: run of show, crew can tick).
   Plan: 1 database · 2 "Share" on the event page (create / copy / change key / off) · 3 shared view
   (#k=<key>, no login, run of show only, ticks via the function, no edit / add / import / packing list) · 4 test + live.
   6.1 Migration 20261130000001 (add-only: onsite_event_links + onsite_shared_read / onsite_shared_tick, security
   definer, anon reads no table; key 64 hex in the "#", unique; enabled + can_tick; archived event = link dead;
   event notes never shared, line notes are). Written + tested on a local Postgres 2026-11-30 (anon tables closed,
   right / wrong / junk key, other account, tick / re-tick / untick, line of another event, view-only, off, key
   change, archived, cascade). RUN in the QED project by Romain 2026-11-30
   6.2 "Share" button on the event page (views/shareLink.js; storage.js getShareLink / createShareLink /
   updateShareLink / shareUrl): online only, not in the offline copy (the key must be in the database first).
   No link -> explanation + "Create link" (key made by the database). Link -> address (this site + #k=<key>, so a
   preview link opens the preview) + Copy (clipboard, else selects the text), "Link on", "Crew can tick" (off = view
   only), Save; "New link" (two clicks; new 64-hex key from crypto.getRandomValues, the old link stops). Offline =
   toast "needs a connection". sw.js VERSION onsite-v6 (+ shareLink.js). Tested in Chromium with a stand-in database
   (create, copy, view only, reopen, new key, off, offline, phone 375 px)
   6.3 Shared view (crew link, no login): main.js sees #k=<64 hex>[/<day id>] -> views/shared.js only (no login,
   no switcher, body.is-shared hides the nav; the brand is not a link). js/sharedStore.js: same read interface as
   storage.js (list / get / subscribe) on onsite_shared_read (storage.sharedRead); last copy in localStorage
   "onsite.shared" (one link per device), refresh every 20 s while visible + online / back to the page / tap the pill;
   pill "Live · 15:33" / "Offline · copy of 15:33" / "Link off". Ticks: update("ros", id, {done_at}) only, shown at
   once, sent at once (storage.sharedTick), refused / no connection = put back + toast. ros.js useShared({store,
   canTick, dayHref}): same screen (day tabs, Now / Next, timeline, filters, Live view, Preview live) without Share /
   Edit / tabs / quick add / paste / import; tapping a line does nothing; no tick boxes on a view-only link. Dead
   link (wrong key, off, archived) = "This link doesn't work anymore" + cached copy cleared. sw.js onsite-v7
   (+ shared.js, sharedStore.js). Tested in Chromium with a stand-in database (rpc same rules as the SQL): no event
   notes / packing list / other event shown, tick + Undo saved, finishing a session moves Now on, owner tick shows
   after refresh, day tabs keep the key, no-connection tick put back, dropped connection shows the last copy,
   view only, link off, wrong key, phone 375 px + Live view, owner app unchanged
   LIVE 2026-11-30: pushed to main at Romain's request (fast-forward to 0e89e05) WITHOUT a preview test: the
   preview domain still followed an older branch (served onsite-v5, no Print button). To test on the preview later:
   Vercel onsite -> Settings -> Domains -> onsite-preview.ownhq.app -> Git Branch = the working branch
   Tested live by Romain 2026-11-30: BC4EU link opens without login, ticks sync both ways
7. AV run of show tab (Romain, 2026-11-30: "one tab for run of show, one for the material, one for AV run of show",
   from his AV PDF; tick per session). Plan: 1 database · 2 tab + paste import (BC4EU data prepared from the PDF,
   never committed) · 3 live. Names + organisation + online, no photos (Romain 2026-11-30).
   7.1 Migration 20261130000002 (add-only: onsite_av_items: day, kind session / break, start / end, code, title,
   on_stage / in_room / online, people jsonb [{name, org, role, online}] max 30, notes, position, done_at; RLS like
   the other onsite_* tables; not in the crew share link). Tested on a local Postgres 2026-11-30. RUN by Romain 2026-11-30
   7.2 Tab "AV run of show" (views/av.js, #/event/<id>/av/<day id>; storage TABLES.av + cascades): day tabs (today,
   else the next day with AV lines); summary "n/N sessions finished" + "Online · n remote speakers: name (time · code)";
   one row per item like the AV PDF: time · code (green caps) + title · on stage (big number, incl. / no moderator,
   n in room + n online; avStage) · people (moderator first, MODERATOR tag, ONLINE in blue boxes, --av-online tokens
   in app.css) · tick (session finished, Undo). Breaks = amber bands, no tick. On the day: avNow = first unticked
   started session "On stage" (+ "n min over"), next one "Next"; refresh 30 s. Tap = edit (times, day, code, title,
   counts, people as text, notes) / delete (Undo). "Import": text format parseAvText (rules.js: "Day YYYY-MM-DD",
   "09:20-10:05 | code | title | on stage | in room | online", "- MOD / ONLINE Name | Org", "> note", one field =
   break), live preview per day, errors with line numbers, "Replace the AV lines already on those days" (default on),
   Undo restores. sw.js onsite-v8 (+ av.js). BC4EU text prepared from the PDF in the session scratchpad (never
   committed): 14 sessions + 5 breaks per day, 5 / 3 online, counts = names. Tested in Chromium with the stand-in
   database (import, tick, edit, re-import + Undo, live on stage / over / next, errors, run of show untouched,
   phone 390 px dark)
   LIVE 2026-11-30: pushed to main at Romain's request (01d6bde, onsite-v8); BC4EU text imported by Romain, works.
   7.3 NEXT (Romain 2026-11-30: "it needs to be easier to import the programme"): "Import from PDF / link" on the
   AV tab, like 4c but with people: upload the AV PDF (or paste a link) -> api reads it with Claude -> review screen
   -> import. The AV PDF is ~4.3 MB (photos): over Vercel's 4.5 MB body once base64'd, so the browser extracts the
   text (pdf.js) or renders small page images first and sends those. Same upload option for the Run of show import.
8. Onsite-only logins (Romain, 2026-12-19): a colleague gets their own account (own empty space, RLS own rows)
   with only 'onsite' in hq_access. Footer "QED HQ" link (-> Tasks HQ) wrapped in #footer-qed, hidden unless
   hq_access has 'qed' (showQedLink in main.js; unknown list = shown, like the switcher; never on a share link).
   Tasks HQ shows "No access" to accounts without 'qed' (see qed/CLAUDE.md 7y). Tested in Chromium with a stand-in login
   + by Romain on the preview; LIVE 2026-12-19 (pushed to main at Romain's request)
5. After the event: templates, link to QED HQ projects

## Test address
- Local: `python3 serve.py` in onsite/ -> http://localhost:8002 (login at /_hq/).
- Preview: Vercel project "onsite" (created 2026-11-26; Root Directory typed in Settings because the import
  picker only lists folders on main), onsite-preview.ownhq.app assigned to the working branch, Vercel
  Authentication off. js/hqBase.js then loads the login file from hq-preview.ownhq.app. A branch only gets a
  deployment when a push touches onsite/ (ignoreCommand), so a new project needs one such push first.
