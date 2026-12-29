-- Highway Sandesh, steps 4 and 5: the e-paper and stories made from it.

-- Issues. Two papers can carry the same date, so each date has editions.
create table public.issues (
  id bigint generated always as identity primary key,
  day date not null check (day between '2000-01-01' and '2100-01-01'),
  edition smallint not null default 1 check (edition between 1 and 9),
  volume smallint check (volume between 1 and 300),
  number text not null default '' check (char_length(number) <= 24),
  status text not null default 'draft' check (status in ('draft', 'published')),
  publish_at timestamptz,
  -- [{"src": big picture, "small": picture for normal reading, "w": 2000, "h": 3200}, ...]
  pages jsonb not null check (jsonb_typeof(pages) = 'array' and jsonb_array_length(pages) between 1 and 60 and pg_column_size(pages) < 65536),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (day, edition),
  check (status = 'draft' or publish_at is not null)
);
create index issues_live on public.issues (day desc, edition) where status = 'published';

-- The text and photo places of each page. Staff use it to make stories; readers never see it.
create table public.issue_pages (
  issue_id bigint not null references public.issues (id) on delete cascade,
  page smallint not null check (page between 1 and 60),
  lines jsonb not null default '[]' check (jsonb_typeof(lines) = 'array'),
  photos jsonb not null default '[]' check (jsonb_typeof(photos) = 'array'),
  primary key (issue_id, page)
);

-- Which paper and page a story came from.
alter table public.stories add column issue_id bigint references public.issues (id) on delete set null, add column issue_page smallint check (issue_page between 1 and 60);
create index stories_issue on public.stories (issue_id) where issue_id is not null;
grant insert (issue_id, issue_page) on public.stories to authenticated;

alter table public.issues enable row level security;
alter table public.issue_pages enable row level security;
revoke all on public.issues, public.issue_pages from anon, authenticated;
grant select (id, day, edition, volume, number, status, publish_at, pages, updated_at) on public.issues to anon;
grant select, delete on public.issues to authenticated;
grant insert (day, edition, volume, number, status, publish_at, pages, created_by) on public.issues to authenticated;
grant update (day, edition, volume, number, status, publish_at, pages) on public.issues to authenticated;
grant select, insert, update, delete on public.issue_pages to authenticated;
grant all on public.issues, public.issue_pages to service_role;
create policy "readers see published issues" on public.issues for select to anon using (status = 'published' and publish_at <= now());
create policy "staff see issues" on public.issues for select to authenticated using ((select private.my_role()) is not null);
create policy "editors add issues" on public.issues for insert to authenticated with check ((select private.can_publish()) and created_by = (select auth.uid()));
create policy "editors change issues" on public.issues for update to authenticated using ((select private.can_publish())) with check ((select private.can_publish()));
create policy "editors remove issues" on public.issues for delete to authenticated using ((select private.can_publish()));
create policy "staff see page text" on public.issue_pages for select to authenticated using ((select private.my_role()) is not null);
create policy "editors add page text" on public.issue_pages for insert to authenticated with check ((select private.can_publish()));
create policy "editors change page text" on public.issue_pages for update to authenticated using ((select private.can_publish())) with check ((select private.can_publish()));
create policy "editors remove page text" on public.issue_pages for delete to authenticated using ((select private.can_publish()));

create function private.touch_issue() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  new.updated_by := coalesce((select auth.uid()), old.updated_by);
  return new;
end $$;
create trigger touch_issue before update on public.issues for each row execute function private.touch_issue();

create function private.log_issue() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    insert into public.activity (actor, action, detail) values ((select auth.uid()), 'issue.deleted', jsonb_build_object('title', to_char(old.day, 'DD-MM-YYYY')));
  elsif new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    insert into public.activity (actor, action, detail) values ((select auth.uid()), 'issue.published', jsonb_build_object('id', new.id, 'title', to_char(new.day, 'DD-MM-YYYY')));
  end if;
  return coalesce(new, old);
end $$;
revoke all on function private.touch_issue(), private.log_issue() from public;
create trigger log_issue after insert or delete or update of status on public.issues for each row execute function private.log_issue();

-- Files: page pictures that no issue uses can be removed, like unused photos.
create function private.paper_used(link text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.issues i, jsonb_array_elements(i.pages) p where p ->> 'src' = link or p ->> 'small' = link)
$$;
revoke all on function private.paper_used(text) from public;
grant execute on function private.paper_used(text) to authenticated;
create policy "editors remove unused page pictures" on public.media for delete to authenticated
  using ((select private.can_publish()) and kind = 'epaper' and not private.paper_used(url));

create or replace function public.unused_photos() returns table (id uuid, url text, bytes integer, created_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select m.id, m.url, m.bytes, m.created_at from public.media m
  where m.created_at < now() - interval '1 day' and case m.kind when 'photo' then not private.photo_used(m.url) when 'epaper' then not private.paper_used(m.url) else false end
  order by m.bytes desc limit 200
$$;

-- The complaints officer, given by the client on 29 December 2026. A text that staff already changed is left alone.
update public.pages set
  body_hi = split_part(body_hi, '## शिकायत अधिकारी', 1) || E'## शिकायत अधिकारी\n\nगौतम सुखीजा\n\nफोन: 9251439001, 9829095933\n\nईमेल: highwaysandeshjpr@gmail.com\n\nजवाब आमतौर पर 6 से 8 घंटे में या उससे पहले मिल जाता है।',
  body_en = split_part(body_en, '## Complaints officer', 1) || E'## Complaints officer\n\nGautam Sukhija\n\nPhone: 9251439001, 9829095933\n\nEmail: highwaysandeshjpr@gmail.com\n\nWe usually reply within 6 to 8 hours, or sooner.',
  sample = false, updated_at = now()
where id = 'complaints' and body_hi like '%क्लाइंट से मिलने पर%';
