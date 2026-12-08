-- Family schema: families, parents and kid profiles, isolated per family by row-level security.
-- Tables are not exposed to the Data API by default, so every grant below is explicit.

create schema if not exists private;
grant usage on schema private to authenticated;

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);

create table public.parents (
  user_id uuid primary key references auth.users (id) on delete cascade,
  family_id uuid not null references public.families (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  created_at timestamptz not null default now()
);
create index parents_family_id_idx on public.parents (family_id);

create table public.kid_profiles (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  avatar_id text not null check (char_length(avatar_id) between 1 and 40),
  created_at timestamptz not null default now()
);
create index kid_profiles_family_id_idx on public.kid_profiles (family_id);

alter table public.families enable row level security;
alter table public.parents enable row level security;
alter table public.kid_profiles enable row level security;

-- Supabase's default privileges can grant new tables to anon and authenticated, depending on the
-- environment. Start from nothing so local and hosted databases end up with identical access.
revoke all on public.families, public.parents, public.kid_profiles from anon, authenticated;

-- The signed-in user's family, taken from the session and never from a value the client sends.
-- Security definer so it can read parents without recursing into that table's own policies.
create function private.current_family_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select family_id from public.parents where user_id = (select auth.uid());
$$;
revoke execute on function private.current_family_id() from public, anon;
grant execute on function private.current_family_id() to authenticated;

grant select, update (name) on public.families to authenticated;
create policy families_select on public.families for select to authenticated
  using (id = (select private.current_family_id()));
create policy families_update on public.families for update to authenticated
  using (id = (select private.current_family_id()))
  with check (id = (select private.current_family_id()));

grant select, update (display_name) on public.parents to authenticated;
create policy parents_select on public.parents for select to authenticated
  using (family_id = (select private.current_family_id()));
create policy parents_update_own on public.parents for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert (family_id, name, avatar_id), update (name, avatar_id), delete
  on public.kid_profiles to authenticated;
create policy kid_profiles_select on public.kid_profiles for select to authenticated
  using (family_id = (select private.current_family_id()));
create policy kid_profiles_insert on public.kid_profiles for insert to authenticated
  with check (family_id = (select private.current_family_id()));
create policy kid_profiles_update on public.kid_profiles for update to authenticated
  using (family_id = (select private.current_family_id()))
  with check (family_id = (select private.current_family_id()));
create policy kid_profiles_delete on public.kid_profiles for delete to authenticated
  using (family_id = (select private.current_family_id()));

-- Called once after signup. Creates the family and links the caller as its parent in one step,
-- because a new parent has no family yet and so could not pass the policies above.
create function public.create_family(family_name text, parent_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  new_family_id uuid;
begin
  if caller is null then
    raise exception 'not signed in';
  end if;
  if exists (select 1 from public.parents where user_id = caller) then
    raise exception 'user already belongs to a family';
  end if;

  insert into public.families (name) values (family_name) returning id into new_family_id;
  insert into public.parents (user_id, family_id, display_name)
  values (caller, new_family_id, parent_name);
  return new_family_id;
end;
$$;
revoke execute on function public.create_family(text, text) from public, anon;
grant execute on function public.create_family(text, text) to authenticated;
