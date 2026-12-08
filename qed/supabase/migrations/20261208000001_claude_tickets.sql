-- =====================================================================
-- Tasks HQ — tasks delegated to Claude (Romain, 2026-12-08)
--
-- A task delegated to "Claude" (delegated_to = 'Claude') is a ticket. An
-- hourly Claude run picks up the queued ones, does the work, writes its
-- result on the task and hands it back for review. Romain ticks the task
-- when happy, or sends it back to Claude with a comment in the notes.
--
-- Same idea as Staff HQ's team link and Onsite HQ's share link: Claude has
-- NO table access. It calls two functions that check a secret key first:
--   qed_claude_queue()                        -> queued tasks delegated to Claude
--   qed_claude_update(task, status, result)   -> set the Claude status + result
-- The key travels in the request header "x-claude-key" (never in the
-- address). Only its SHA-256 is stored. Leaked key = make a new one (see
-- the queries at the end): the old one stops at once.
--
-- What Claude sees: only open tasks delegated to Claude, with their title,
-- notes, due date, priority, scope and project name. Nothing else.
-- What Claude can change: claude_status and claude_result of those tasks.
-- It cannot tick, edit, add or delete tasks.
--
-- Claude status:
--   queued        waiting for the next run (set automatically on delegating)
--   working       a run picked it up
--   needs_review  result written, Romain to check
--   blocked       Claude needs something: the question is in claude_result
--
-- Add-only: three new columns on qed_tasks, one new table, one trigger, a
-- few functions. One existing function is replaced: qed_monday_reset now
-- skips tasks delegated to Claude (see below). Nothing is removed.
-- Run in the QED project's SQL Editor, AFTER the earlier migrations.
-- =====================================================================


-- ---------------------------------------------------------------------
-- New columns on qed_tasks
-- ---------------------------------------------------------------------
alter table public.qed_tasks
  add column claude_status     text
                               check (claude_status in ('queued', 'working', 'needs_review', 'blocked')),
  -- Claude's answer: the result, links to drafts / files, or its question.
  -- Up to 20 000 characters (longer work goes to a file, linked here).
  add column claude_result     text check (length(claude_result) <= 20000),
  add column claude_updated_at timestamptz;

create index qed_tasks_claude_queue_idx on public.qed_tasks (user_id, created_at)
  where claude_status = 'queued' and not done;


-- ---------------------------------------------------------------------
-- Delegating to Claude queues the task; delegating to someone else (or
-- nobody) clears the Claude status. The result stays, for the record.
-- The app may also set claude_status = 'queued' itself ("Send back").
-- ---------------------------------------------------------------------
create or replace function public.qed_tasks_claude_queue()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.delegated_to = 'Claude'
     and (tg_op = 'INSERT' or old.delegated_to is distinct from 'Claude') then
    new.claude_status := coalesce(new.claude_status, 'queued');
    new.claude_updated_at := now();
  elsif new.delegated_to is distinct from 'Claude' then
    new.claude_status := null;
  end if;
  if tg_op = 'UPDATE' and new.claude_status is distinct from old.claude_status then
    new.claude_updated_at := now();
  end if;
  return new;
end;
$$;

create trigger qed_tasks_claude_queue
  before insert or update of delegated_to, claude_status on public.qed_tasks
  for each row execute function public.qed_tasks_claude_queue();


-- ---------------------------------------------------------------------
-- qed_claude_access: Claude's key, one per account. Nobody but the SQL
-- Editor can read or change it (RLS on, no policy).
-- ---------------------------------------------------------------------
create table public.qed_claude_access (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  key_hash     bytea not null unique,
  enabled      boolean not null default true,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz
);

alter table public.qed_claude_access enable row level security;
revoke all on public.qed_claude_access from anon, authenticated;


-- ---------------------------------------------------------------------
-- The account whose key is in the "x-claude-key" header, or null.
-- Internal: not callable by anon or the app.
-- ---------------------------------------------------------------------
create or replace function public.qed_claude_user()
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_key  text;
  v_user uuid;
begin
  v_key := nullif(current_setting('request.headers', true), '')::json ->> 'x-claude-key';
  if v_key is null or v_key !~ '^[0-9a-f]{64}$' then
    return null;
  end if;
  update public.qed_claude_access
     set last_used_at = now()
   where key_hash = sha256(convert_to(v_key, 'UTF8'))
     and enabled
  returning user_id into v_user;
  return v_user;
end;
$$;
revoke all on function public.qed_claude_user() from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- qed_claude_queue()
--   Right key -> the open tasks delegated to Claude with status queued,
--   oldest first (max 20). Wrong / no key -> error.
-- ---------------------------------------------------------------------
create or replace function public.qed_claude_queue()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  v_user := public.qed_claude_user();
  if v_user is null then
    raise exception 'Wrong or missing key.' using errcode = '28000';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', t.id, 'title', t.title, 'notes', t.notes,
             'due_date', t.due_date, 'priority', t.priority, 'scope', t.scope,
             'project', p.name, 'previous_result', t.claude_result,
             'created_at', t.created_at)
           order by t.created_at)
    from (select * from public.qed_tasks
          where user_id = v_user
            and delegated_to = 'Claude'
            and claude_status = 'queued'
            and not done
          order by created_at
          limit 20) t
    left join public.qed_projects p on p.id = t.project_id), '[]'::jsonb);
end;
$$;
revoke all on function public.qed_claude_queue() from public;
grant execute on function public.qed_claude_queue() to anon;


-- ---------------------------------------------------------------------
-- qed_claude_update(task id, status, result)
--   Sets claude_status (working / needs_review / blocked) and, when given,
--   claude_result, on one open task of the key's account delegated to
--   Claude. Changes nothing else. Returns the new status.
-- ---------------------------------------------------------------------
create or replace function public.qed_claude_update(p_task uuid, p_status text, p_result text default null)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user   uuid;
  v_status text;
begin
  v_user := public.qed_claude_user();
  if v_user is null then
    raise exception 'Wrong or missing key.' using errcode = '28000';
  end if;
  if p_status is null or p_status not in ('working', 'needs_review', 'blocked') then
    raise exception 'Status must be working, needs_review or blocked.' using errcode = '22023';
  end if;
  update public.qed_tasks
     set claude_status = p_status,
         claude_result = coalesce(p_result, claude_result)
   where id = p_task
     and user_id = v_user
     and delegated_to = 'Claude'
     and not done
  returning claude_status into v_status;
  if not found then
    raise exception 'No open task delegated to Claude with this id.' using errcode = 'P0002';
  end if;
  return v_status;
end;
$$;
revoke all on function public.qed_claude_update(uuid, text, text) from public;
grant execute on function public.qed_claude_update(uuid, text, text) to anon;


-- ---------------------------------------------------------------------
-- qed_claude_new_key(email): makes (or replaces) the account's key and
-- shows it ONCE. Only the SQL Editor can run it. Copy the key straight
-- into the secure form Claude shows; never paste it in a chat.
-- ---------------------------------------------------------------------
create or replace function public.qed_claude_new_key(p_email text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_key  text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then
    raise exception 'No account with this email.';
  end if;
  insert into public.qed_claude_access (user_id, key_hash)
  values (v_user, sha256(convert_to(v_key, 'UTF8')))
  on conflict (user_id) do update
    set key_hash = excluded.key_hash, enabled = true, created_at = now(), last_used_at = null;
  return v_key;
end;
$$;
revoke all on function public.qed_claude_new_key(text) from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- Monday reset: leave tasks delegated to Claude alone (otherwise every
-- Monday would clear delegated_to and drop them from Claude's queue).
-- Same function as in 20261125000002, plus "delegated_to is distinct
-- from 'Claude'". The schedule (qed-monday-reset) stays as it is.
-- This is the only existing thing this migration replaces.
-- ---------------------------------------------------------------------
create or replace function public.qed_monday_reset()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  changed integer;
begin
  update public.qed_tasks
     set state = 'active',
         delegated_to = null,
         priority = null,
         scope = null,
         period = null,
         is_meeting = false,
         meeting_name = null,
         ongoing = false
   where not done
     and delegated_to is distinct from 'Claude'
     and (state <> 'active' or delegated_to is not null or priority is not null
          or scope is not null or period is not null or is_meeting or meeting_name is not null
          or ongoing);
  get diagnostics changed = row_count;
  return changed;
end;
$$;

revoke all on function public.qed_monday_reset() from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- Useful queries (SQL Editor)
--   Make / replace the key:  select public.qed_claude_new_key('<your hq email>');
--   Turn Claude off:         update public.qed_claude_access set enabled = false;
--   Turn it back on:         update public.qed_claude_access set enabled = true;
--   Last time Claude came:   select last_used_at from public.qed_claude_access;
--   Claude's tasks:          select title, claude_status, claude_updated_at
--                            from public.qed_tasks
--                            where delegated_to = 'Claude' and not done;
-- ---------------------------------------------------------------------
