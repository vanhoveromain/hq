-- =====================================================================
-- Onsite HQ — secret share link per event (Romain, 2026-11-30)
--
-- A crew member opens onsite.ownhq.app/#k=<key> WITHOUT a login and sees
-- that event's run of show (day tabs, Now / Next, timeline), and may tick
-- lines as done / finished. Nothing else: no packing list, no other event,
-- no editing, adding or deleting.
--
-- Same idea as Staff HQ's team link (20261127000001): anon can read NO
-- table; it can only call two functions that check the key first:
--   onsite_shared_read(key)              -> the event's days + run of show
--   onsite_shared_tick(key, line, done)  -> tick / untick one line of it
--
-- The key is in the "#" part of the address, so it never reaches a server
-- log or a referrer. Leaked link = change the key (or turn the link off):
-- the old link stops working at once.
--
-- What the link shows: event name, venue, address, rooms; days; every run-
-- of-show line with its owner, room, notes and speaker counts. NOT the
-- event's own notes. Line notes DO go out: keep contact details out of them
-- for a shared event.
--
-- Add-only: one new table + two functions, nothing existing is touched.
-- Run in the QED project's SQL Editor, AFTER the earlier migrations.
-- =====================================================================


-- ---------------------------------------------------------------------
-- onsite_event_links: one secret link per event
-- ---------------------------------------------------------------------
create table public.onsite_event_links (
  event_id    uuid primary key references public.onsite_events (id) on delete cascade,
  user_id     uuid not null default auth.uid()
              references auth.users (id) on delete cascade,
  -- 64 random hex characters (two random UUIDs, dashes removed). The app
  -- may also set a new one (crypto random, same format) to change the key.
  key         text not null unique
              default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
              check (key ~ '^[0-9a-f]{64}$'),
  -- Off = the link opens nothing (kept so it can be turned on again).
  enabled     boolean not null default true,
  -- The crew may tick lines (Romain, 2026-11-30). Off = view only.
  can_tick    boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index onsite_event_links_user_idx on public.onsite_event_links (user_id);

create trigger onsite_event_links_set_updated_at
  before update on public.onsite_event_links
  for each row execute function public.set_updated_at();

-- Owner only (to create, copy, change or turn off the link); nothing for anon.
alter table public.onsite_event_links enable row level security;
create policy "Owner can do everything" on public.onsite_event_links
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.onsite_events e
                where e.id = event_id and e.user_id = (select auth.uid()))
  );
revoke all on public.onsite_event_links from anon;
grant select, insert, update, delete on public.onsite_event_links to authenticated;


-- ---------------------------------------------------------------------
-- The link's event, or null (wrong key, link off, event archived).
-- Internal: not callable by anon or the app.
-- ---------------------------------------------------------------------
create or replace function public.onsite_link_event(p_key text)
returns public.onsite_event_links
language sql
stable
security definer
set search_path = ''
as $$
  select l.*
  from public.onsite_event_links l
  join public.onsite_events e on e.id = l.event_id
  where p_key ~ '^[0-9a-f]{64}$'
    and l.key = p_key
    and l.enabled
    and e.archived_at is null;
$$;
revoke all on function public.onsite_link_event(text) from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- onsite_shared_read(key)
--   Right key -> { event, days, ros, can_tick }
--   Wrong key / link off -> null (nothing at all)
-- ---------------------------------------------------------------------
create or replace function public.onsite_shared_read(p_key text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_link public.onsite_event_links;
begin
  v_link := public.onsite_link_event(p_key);
  if v_link.event_id is null then
    return null;
  end if;
  return jsonb_build_object(
    'can_tick', v_link.can_tick,
    'event', (
      select jsonb_build_object('id', e.id, 'name', e.name, 'venue', e.venue,
                                'address', e.address, 'rooms', to_jsonb(e.rooms))
      from public.onsite_events e where e.id = v_link.event_id),
    'days', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'event_id', d.event_id, 'day', d.day,
                                          'kind', d.kind, 'label', d.label) order by d.day)
      from public.onsite_days d where d.event_id = v_link.event_id), '[]'::jsonb),
    'ros', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', r.id, 'event_id', r.event_id, 'day_id', r.day_id, 'kind', r.kind,
               'start_time', r.start_time, 'end_time', r.end_time, 'title', r.title,
               'owner', r.owner, 'room', r.room, 'notes', r.notes, 'position', r.position,
               'done_at', r.done_at, 'speakers', r.speakers, 'moderators', r.moderators)
             order by r.start_time, r.position)
      from public.onsite_ros_items r where r.event_id = v_link.event_id), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.onsite_shared_read(text) from public;
grant execute on function public.onsite_shared_read(text) to anon, authenticated;


-- ---------------------------------------------------------------------
-- onsite_shared_tick(key, line id, done)
--   Ticks (done = true) or unticks one run-of-show line of the link's
--   event. Changes done_at only. Returns the line's new done_at (null when
--   unticked). Errors: wrong key / link off / view-only link / line not in
--   this event.
-- ---------------------------------------------------------------------
create or replace function public.onsite_shared_tick(p_key text, p_item uuid, p_done boolean)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_link public.onsite_event_links;
  v_done timestamptz;
begin
  v_link := public.onsite_link_event(p_key);
  if v_link.event_id is null then
    raise exception 'This link no longer works.' using errcode = '28000';
  end if;
  if not v_link.can_tick then
    raise exception 'This link is view only.' using errcode = '42501';
  end if;
  update public.onsite_ros_items
     set done_at = case
                     when not coalesce(p_done, false) then null
                     else coalesce(done_at, now())   -- already ticked: keep the first time
                   end
   where id = p_item and event_id = v_link.event_id
  returning done_at into v_done;
  if not found then
    raise exception 'This line is not in the shared run of show.' using errcode = 'P0002';
  end if;
  return v_done;
end;
$$;
revoke all on function public.onsite_shared_tick(text, uuid, boolean) from public;
grant execute on function public.onsite_shared_tick(text, uuid, boolean) to anon, authenticated;


-- ---------------------------------------------------------------------
-- Useful queries (SQL Editor)
--   Links:            select e.name, l.enabled, l.can_tick,
--                            'https://onsite.ownhq.app/#k=' || l.key as link
--                     from public.onsite_event_links l
--                     join public.onsite_events e on e.id = l.event_id;
--   Change a key:     update public.onsite_event_links
--                     set key = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
--                     where event_id = '<event id>';
--   Turn a link off:  update public.onsite_event_links set enabled = false where event_id = '<event id>';
-- ---------------------------------------------------------------------
