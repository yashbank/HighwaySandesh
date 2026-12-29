-- Highway Sandesh, step 1: people, theme, uploaded files, activity log.
-- Everything is closed by default. Each table has row level security on.

create schema if not exists private;
revoke all on schema private from public;

create type public.staff_role as enum ('owner', 'editor', 'reporter');

-- Invites -------------------------------------------------------------------
-- A login gets rights only if its email is listed here by an owner.
create table public.staff_invites (
  email text primary key check (email = lower(btrim(email)) and email like '%_@_%'),
  role public.staff_role not null,
  full_name text not null default '',
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- People --------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role public.staff_role not null default 'reporter',
  active boolean not null default false,
  must_change_password boolean not null default false,
  created_at timestamptz not null default now()
);

-- Role of the caller, or null when the caller is not active staff.
create function private.my_role() returns public.staff_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = (select auth.uid()) and active
$$;

create function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() = 'owner', false)
$$;

grant usage on schema private to authenticated;
revoke all on all functions in schema private from public;
grant execute on function private.my_role(), private.is_owner() to authenticated;

-- A new login becomes a profile. It is active only when an owner invited that
-- email AND the email is confirmed, so an open sign-up can never gain rights.
create function private.sync_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare inv public.staff_invites;
begin
  insert into public.profiles (id, email)
  values (new.id, coalesce(lower(new.email), ''))
  on conflict (id) do update set email = excluded.email;

  if new.email_confirmed_at is not null then
    delete from public.staff_invites where email = lower(new.email) returning * into inv;
    if found then
      update public.profiles
      set role = inv.role, active = true, full_name = inv.full_name,
          must_change_password = coalesce((new.raw_app_meta_data ->> 'temporary_password')::boolean, false)
      where id = new.id;
    end if;
  end if;
  return new;
end $$;
revoke all on function private.sync_profile() from public;

create trigger on_login_created after insert or update of email, email_confirmed_at on auth.users
  for each row execute function private.sync_profile();

-- The site can never be left without an owner.
create function private.keep_one_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and old.active
     and (tg_op = 'DELETE' or new.role <> 'owner' or not new.active) then
    perform pg_advisory_xact_lock(724001);
    if not exists (select 1 from public.profiles where role = 'owner' and active and id <> old.id) then
      raise exception 'last_owner' using errcode = 'P0001';
    end if;
  end if;
  return coalesce(new, old);
end $$;
revoke all on function private.keep_one_owner() from public;

create trigger keep_one_owner before update or delete on public.profiles
  for each row execute function private.keep_one_owner();

-- Theme ---------------------------------------------------------------------
-- One draft row, and a history of published looks. The newest one is live.
create table public.theme_draft (
  id boolean primary key default true check (id),
  settings jsonb not null check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) < 8192),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.theme_versions (
  id bigint generated always as identity primary key,
  settings jsonb not null check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) < 8192),
  published_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz not null default now()
);

-- Files ---------------------------------------------------------------------
create table public.media (
  id uuid primary key default gen_random_uuid(),
  url text not null unique,
  kind text not null check (kind in ('logo', 'icon', 'photo', 'epaper', 'ad')),
  content_type text not null,
  bytes integer not null check (bytes > 0),
  width integer,
  height integer,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- Activity log --------------------------------------------------------------
create table public.activity (
  id bigint generated always as identity primary key,
  actor uuid references public.profiles (id) on delete set null,
  action text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index activity_recent on public.activity (created_at desc);

create function private.log_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'theme_versions' then
    insert into public.activity (actor, action, detail)
    values ((select auth.uid()), 'theme.published', jsonb_build_object('version', new.id));
  elsif tg_table_name = 'profiles' and (new.role <> old.role or new.active <> old.active) then
    insert into public.activity (actor, action, detail)
    values ((select auth.uid()), 'staff.changed', jsonb_build_object('person', new.id, 'role', new.role, 'active', new.active));
  end if;
  return new;
end $$;
revoke all on function private.log_change() from public;
create trigger log_theme after insert on public.theme_versions for each row execute function private.log_change();
create trigger log_staff after update on public.profiles for each row execute function private.log_change();

-- A person clears their own "change the temporary password" flag.
create function public.password_changed() returns void
language sql security definer set search_path = '' as $$
  update public.profiles set must_change_password = false where id = (select auth.uid())
$$;
revoke all on function public.password_changed() from public, anon;
grant execute on function public.password_changed() to authenticated;

-- Access rules --------------------------------------------------------------
alter table public.staff_invites enable row level security;
alter table public.profiles enable row level security;
alter table public.theme_draft enable row level security;
alter table public.theme_versions enable row level security;
alter table public.media enable row level security;
alter table public.activity enable row level security;

revoke all on public.staff_invites, public.profiles, public.theme_draft, public.theme_versions, public.media, public.activity from anon, authenticated;

grant select on public.theme_versions to anon;
grant select on public.profiles, public.theme_draft, public.theme_versions, public.media, public.activity to authenticated;
grant update (full_name, role, active) on public.profiles to authenticated;
grant insert (id, settings, updated_by, updated_at), update (id, settings, updated_by, updated_at) on public.theme_draft to authenticated;
grant insert (settings, published_by) on public.theme_versions to authenticated;
grant insert (url, kind, content_type, bytes, width, height, created_by) on public.media to authenticated;
grant all on public.staff_invites, public.profiles, public.theme_draft, public.theme_versions, public.media, public.activity to service_role;

create policy "read own profile, staff list for owner and editor" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.my_role()) in ('owner', 'editor'));
create policy "owner manages staff" on public.profiles for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

create policy "owner reads draft" on public.theme_draft for select to authenticated using ((select private.is_owner()));
create policy "owner starts draft" on public.theme_draft for insert to authenticated with check ((select private.is_owner()) and updated_by = (select auth.uid()));
create policy "owner edits draft" on public.theme_draft for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()) and updated_by = (select auth.uid()));

-- The look of the public site is public. Readers need only the newest row.
create policy "readers see the live look" on public.theme_versions for select to anon using (true);
create policy "staff see looks" on public.theme_versions for select to authenticated using ((select private.my_role()) is not null);
create policy "owner publishes" on public.theme_versions for insert to authenticated
  with check ((select private.is_owner()) and published_by = (select auth.uid()));

create policy "staff see files" on public.media for select to authenticated using ((select private.my_role()) is not null);
create policy "staff add files" on public.media for insert to authenticated
  with check (created_by = (select auth.uid()) and ((select private.my_role()) is not null) and (kind not in ('logo', 'icon') or (select private.is_owner())));

create policy "owner and editor see activity" on public.activity for select to authenticated
  using ((select private.my_role()) in ('owner', 'editor'));
