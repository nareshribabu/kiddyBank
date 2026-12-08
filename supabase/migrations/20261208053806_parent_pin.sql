-- Parent PIN: a 4-digit lock for the parent view, never a password.
-- Stored only as a bcrypt hash in a private table the API cannot reach. Every read and write goes
-- through the functions below, which tie the PIN to the signed-in parent and enforce the lockout.

create extension if not exists pgcrypto with schema extensions;

create table private.parent_pins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  pin_hash text not null,
  failed_attempts integer not null default 0 check (failed_attempts between 0 and 4),
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table private.parent_pins enable row level security;
revoke all on private.parent_pins from public, anon, authenticated;

-- One PIN attempt for the signed-in parent: checks the PIN and updates the attempt counters.
-- After 5 wrong tries the PIN is locked for 1 minute. It returns a result instead of raising on a
-- wrong PIN, because raising would roll back the failed-attempt count and defeat the lockout.
create function private.attempt_pin(attempted_pin text)
returns table (ok boolean, locked_for_seconds integer, attempts_left integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_attempts constant integer := 5;
  lock_seconds constant integer := 60;
  caller uuid := auth.uid();
  pin_row private.parent_pins;
begin
  select * into pin_row from private.parent_pins where user_id = caller for update;
  if not found then
    raise exception 'no pin set';
  end if;

  if pin_row.locked_until is not null and pin_row.locked_until > now() then
    return query select false, ceil(extract(epoch from pin_row.locked_until - now()))::integer, 0;
    return;
  end if;

  if pin_row.pin_hash = extensions.crypt(attempted_pin, pin_row.pin_hash) then
    update private.parent_pins set failed_attempts = 0, locked_until = null where user_id = caller;
    return query select true, 0, max_attempts;
    return;
  end if;

  if pin_row.failed_attempts + 1 >= max_attempts then
    update private.parent_pins
      set failed_attempts = 0, locked_until = now() + make_interval(secs => lock_seconds)
      where user_id = caller;
    return query select false, lock_seconds, 0;
  else
    update private.parent_pins set failed_attempts = failed_attempts + 1 where user_id = caller;
    return query select false, 0, max_attempts - (pin_row.failed_attempts + 1);
  end if;
end;
$$;
revoke execute on function private.attempt_pin(text) from public, anon, authenticated;

create function public.has_parent_pin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.parent_pins where user_id = (select auth.uid()));
$$;

create function public.verify_parent_pin(pin text)
returns table (ok boolean, locked_for_seconds integer, attempts_left integer)
language sql
security definer
set search_path = ''
as $$
  select * from private.attempt_pin(pin);
$$;

-- Sets the first PIN, or changes it. Changing needs the current PIN, so a child using a shared
-- device where the parent is signed in cannot reset it. The current-PIN check counts toward the lockout.
create function public.set_parent_pin(new_pin text, current_pin text default null)
returns table (ok boolean, locked_for_seconds integer, attempts_left integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  attempt record;
begin
  if caller is null or not exists (select 1 from public.parents where user_id = caller) then
    raise exception 'only a parent can set a pin';
  end if;
  if new_pin !~ '^[0-9]{4}$' then
    raise exception 'pin must be 4 digits';
  end if;

  if exists (select 1 from private.parent_pins where user_id = caller) then
    select * into attempt from private.attempt_pin(current_pin);
    if not attempt.ok then
      return query select attempt.ok, attempt.locked_for_seconds, attempt.attempts_left;
      return;
    end if;
  end if;

  insert into private.parent_pins (user_id, pin_hash)
  values (caller, extensions.crypt(new_pin, extensions.gen_salt('bf', 10)))
  on conflict (user_id) do update
    set pin_hash = excluded.pin_hash, failed_attempts = 0, locked_until = null, updated_at = now();
  return query select true, 0, 5;
end;
$$;

revoke execute on function public.has_parent_pin() from public, anon;
revoke execute on function public.verify_parent_pin(text) from public, anon;
revoke execute on function public.set_parent_pin(text, text) from public, anon;
grant execute on function public.has_parent_pin() to authenticated;
grant execute on function public.verify_parent_pin(text) to authenticated;
grant execute on function public.set_parent_pin(text, text) to authenticated;
