# QED HQ — database setup

QED HQ has its **own Supabase project** (EU region), separate from the shared hq / Sport HQ project,
so QED client data stays apart from personal data (decided 2026-11-08).

Schema changes only through SQL files in `migrations/`, run in order in the QED project's SQL Editor.
One database serves local testing and the live app, so every migration is flagged before it runs.

## First-time setup (build step 1)

1. **Create the project**: Supabase dashboard → New project. Name `qed-hq`, region in the EU
   (e.g. Frankfurt), and a strong database password saved in your password manager.
2. **Create your account**: Authentication → Users → Add user → Create new user. Use the **same email and
   password** as your hq login (ownhq.app signs in to both projects with them). Tick "Auto Confirm User".
3. **Close sign-ups**: Authentication → Sign In / Providers → turn off "Allow new users to sign up".
   The app's public key is public by design; without this, anyone could create an account here.
4. **Turn on the scheduler**: Integrations → Cron → enable (installs `pg_cron`).
5. **Run the migration**: SQL Editor → new query → paste `migrations/20261108000001_init_schema.sql` → Run.
   Expect "Success". It must run **after** step 2 (the 4 starter links are given to your account).
6. **Check**:
   - Table Editor: `qed_projects`, `qed_tasks`, `qed_links`, each marked "RLS enabled".
   - `qed_links` holds 4 rows (the Tools links).
   - Integrations → Cron → Jobs: `qed-rollover-tasks`, every hour at :05.
7. **For build step 2**, copy from Settings → API Keys: the **Project URL** and the **publishable key**.
   Both are safe to put in browser code. **Never** copy the secret / `service_role` key anywhere.

## What is in the database

| Table | Holds |
|---|---|
| `qed_projects` | Events, non-event projects and sales leads (`type = 'sales'`) |
| `qed_tasks` | Tasks, linked or not to a project |
| `qed_links` | The Tools panel links on Home |
| `onsite_events` | Onsite HQ (onsite.ownhq.app, separate app, same database): an event on site (venue, rooms) |
| `onsite_days` | Onsite HQ: an event's days (setup, event, teardown) |
| `onsite_ros_items` | Onsite HQ: run of show; `programme` lines (no tick) and `task` lines (`done_at`) |
| `onsite_materials` | Onsite HQ: QED's master material list |
| `onsite_pack_items` | Onsite HQ: an event's packing list (`packed_at`, `returned_at`) |
| `onsite_av_items` | Onsite HQ: an event's AV run of show (sessions, people on stage / online, moderator + speakers, tick) |
| `onsite_event_links` | Onsite HQ: an event's secret share link (key, on/off, crew may tick) |
| `qed_claude_access` | Tasks HQ: SHA-256 of Claude's key for tasks delegated to Claude (no app access) |
| `staff_docs` | Staff HQ (staff.ownhq.app, same database): the staff schedule, one row per document (`config/main`, `events/<id>`, `notes/<date>`) |
| `staff_editors` | Staff HQ: who may change the schedule (Romain) |
| `staff_link` | Staff HQ: the key of the team's secret link (one row) |

- `qed_rollover_tasks()`: moves every open task due before today (Brussels time) to today, and adds 1 to its
  `rolled_over` count (since migration 20261113000001). Run by the
  scheduler at 5 past every hour, and by the app when it opens. Safe to run any number of times.
- Every table: Row Level Security, one policy "you only see and change your own rows"; no access for
  visitors who are not logged in.

## Staff HQ (migration 20261127000001)

- Editors (`staff_editors`) read and write `staff_docs`; nobody else can read any `staff_*` table.
- The team reads without a login through `staff_read(key)`: right key = the whole schedule, wrong key = nothing.
- Team link: `select 'https://staff.ownhq.app/#k=' || key from public.staff_link;`
- Link leaked? Change the key (old link stops at once):
  `update public.staff_link set key = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');`

## Onsite HQ share links (migration 20261130000001)

- One secret link per event: `onsite.ownhq.app/#k=<key>`, no login. Opens that event's days + run of show only
  (no packing list, no event notes); the crew may tick lines (`can_tick`, default on). Nothing else is writable.
- anon reads no table: only `onsite_shared_read(key)` and `onsite_shared_tick(key, line, done)`, which check the key.
- Links: `select e.name, l.enabled, l.can_tick, 'https://onsite.ownhq.app/#k=' || l.key from public.onsite_event_links l join public.onsite_events e on e.id = l.event_id;`
- Link leaked? Change the key (old link stops at once):
  `update public.onsite_event_links set key = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') where event_id = '<event id>';`
