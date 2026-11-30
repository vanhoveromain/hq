-- =====================================================================
-- Onsite HQ — AV run of show (Romain, 2026-11-30)
--
-- A third tab on an event, next to Run of show and Packing list: the run of
-- show for the AV team, laid out like the AV PDF (time, session code +
-- title, people on stage / in room / online, moderator + speakers with
-- organisation, who joins online), with a tick per session.
-- First use: Blockchain for Europe Summit 2026 (1-2 Dec).
--
-- Separate from onsite_ros_items on purpose: the event run of show (tasks +
-- programme) and its crew share link stay exactly as they are.
--
-- People: name + organisation + moderator / speaker + online, NO photos.
-- Decided by Romain 2026-11-30 (reverses "counts only" for the AV run of
-- show): the AV team needs names for lower-thirds and remote connections;
-- they are public programme speakers. Delete the event's AV lines after the
-- event if they are no longer needed.
--
-- Add-only: one new table, nothing existing is touched. The live app keeps
-- working. Run in the QED project's SQL Editor, AFTER the earlier
-- migrations.
-- =====================================================================

create table public.onsite_av_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid()
              references auth.users (id) on delete cascade,
  event_id    uuid not null references public.onsite_events (id) on delete cascade,
  day_id      uuid not null,
  -- 'session' = on stage, ticked when finished; 'break' = break / lunch /
  -- drinks / closing line (no people, no tick).
  kind        text not null default 'session'
              check (kind in ('session', 'break')),
  start_time  time not null,
  end_time    time,
  -- Session code + format as on the AV sheet: "P1 · Panel",
  -- "Fireside chat 1 · Ripple", "Keynote". Empty for breaks.
  code        text check (char_length(code) <= 100),
  title       text not null check (length(trim(title)) > 0 and char_length(title) <= 300),
  -- People counts as on the sheet ("4 incl. moderator · 2 in room + 2 online").
  on_stage    integer check (on_stage is null or on_stage between 0 and 50),
  in_room     integer check (in_room  is null or in_room  between 0 and 50),
  online      integer check (online   is null or online   between 0 and 50),
  -- [{ "name": "…", "org": "…", "role": "moderator" | "speaker", "online": true|false }]
  people      jsonb not null default '[]'::jsonb
              check (jsonb_typeof(people) = 'array'
                     and jsonb_array_length(people) <= 30
                     and pg_column_size(people) <= 20000),
  notes       text check (char_length(notes) <= 2000),
  position    integer not null default 0,
  done_at     timestamptz,   -- session finished (ticked)
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint onsite_av_items_day_same_event
    foreign key (day_id, event_id)
    references public.onsite_days (id, event_id) on delete cascade
);

create index onsite_av_items_event_day_idx
  on public.onsite_av_items (event_id, day_id, start_time, position);

create trigger onsite_av_items_set_updated_at
  before update on public.onsite_av_items
  for each row execute function public.set_updated_at();

-- Same lock as the other onsite_* tables: own rows only, on your own event.
alter table public.onsite_av_items enable row level security;
create policy "Owner can do everything" on public.onsite_av_items
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.onsite_events e
                where e.id = event_id and e.user_id = (select auth.uid()))
  );
revoke all on public.onsite_av_items from anon;
grant select, insert, update, delete on public.onsite_av_items to authenticated;
