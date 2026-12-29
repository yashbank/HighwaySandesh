-- Highway Sandesh, step 2: stories, videos, places and search.
-- Readers see a story only when it is published and its time has come, so a
-- scheduled story opens by itself. Staff rights come with the admin (step 3).

create table public.sections (
  id text primary key check (id ~ '^[a-z][a-z0-9-]{1,40}$'),
  name_hi text not null check (char_length(name_hi) between 1 and 60),
  name_en text not null check (char_length(name_en) between 1 and 60),
  sort smallint not null default 0
);
create table public.places (
  id text primary key check (id ~ '^[a-z][a-z0-9-]{1,40}$'),
  name_hi text not null check (char_length(name_hi) between 1 and 60),
  name_en text not null check (char_length(name_en) between 1 and 60),
  sort smallint not null default 0
);

insert into public.sections (id, name_hi, name_en, sort) values
  ('rajasthan', 'राजस्थान', 'Rajasthan', 1), ('market', 'बाज़ार', 'Market', 2),
  ('health', 'हेल्थ', 'Health', 3), ('editorial', 'सम्पादकीय', 'Editorial', 4);
insert into public.places (id, name_hi, name_en, sort) values
  ('jaipur', 'जयपुर', 'Jaipur', 1), ('sikar', 'सीकर', 'Sikar', 2),
  ('bhilwara', 'भीलवाड़ा', 'Bhilwara', 3), ('sirohi', 'सिरोही', 'Sirohi', 4);

create table public.stories (
  id bigint generated always as identity primary key,
  kind text not null default 'story' check (kind in ('story', 'video')),
  origin text not null default 'staff' check (origin in ('staff', 'pdf', 'sample')),
  section_id text not null references public.sections (id) on update cascade,
  place_id text references public.places (id) on update cascade,
  status text not null default 'draft' check (status in ('draft', 'published')),
  publish_at timestamptz,
  -- Place in the big front page show: 1 is first. Empty means not in it.
  lead smallint check (lead between 1 and 9),
  breaking boolean not null default false,
  title_hi text not null check (char_length(title_hi) between 1 and 300),
  summary_hi text not null default '' check (char_length(summary_hi) <= 600),
  -- Paragraphs are split by an empty line. "## " starts a small heading.
  body_hi text not null default '' check (char_length(body_hi) <= 60000),
  title_en text not null default '' check (char_length(title_en) <= 300),
  summary_en text not null default '' check (char_length(summary_en) <= 600),
  body_en text not null default '' check (char_length(body_en) <= 60000),
  -- Readers get the English text only after a person has checked it.
  english_checked boolean not null default false,
  cover_url text check (cover_url ~ '^(/[a-z]|https://)[^\s"<>]*$'),
  cover_pos text not null default '50% 40%' check (cover_pos ~ '^\d{1,3}% \d{1,3}%$'),
  cover_alt_hi text not null default '' check (char_length(cover_alt_hi) <= 300),
  cover_alt_en text not null default '' check (char_length(cover_alt_en) <= 300),
  -- A number to show large, such as "44%".
  figure_hi text not null default '' check (char_length(figure_hi) <= 24),
  figure_en text not null default '' check (char_length(figure_en) <= 24),
  figure_note_hi text not null default '' check (char_length(figure_note_hi) <= 200),
  figure_note_en text not null default '' check (char_length(figure_note_en) <= 200),
  youtube_id text check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Dots under letters (nukta) are dropped, so बाज़ार and बाजार both match.
  search_text text not null generated always as (
    lower(replace(normalize(title_hi || ' ' || summary_hi || ' ' || body_hi || ' ' ||
      case when english_checked then title_en || ' ' || summary_en || ' ' || body_en else '' end, NFD), U&'\093C', ''))
  ) stored,
  check (status = 'draft' or publish_at is not null),
  check (kind = 'story' or youtube_id is not null),
  check (not english_checked or title_en <> '')
);
create index stories_live on public.stories (publish_at desc, id desc) where status = 'published';
create index stories_section on public.stories (section_id, publish_at desc) where status = 'published';
create index stories_place on public.stories (place_id, publish_at desc) where status = 'published';

alter table public.sections enable row level security;
alter table public.places enable row level security;
alter table public.stories enable row level security;
revoke all on public.sections, public.places, public.stories from anon, authenticated;
grant select on public.sections, public.places to anon, authenticated;
grant select (id, kind, section_id, place_id, publish_at, lead, breaking, title_hi, summary_hi, body_hi, title_en, summary_en, body_en, english_checked,
  cover_url, cover_pos, cover_alt_hi, cover_alt_en, figure_hi, figure_en, figure_note_hi, figure_note_en, youtube_id, updated_at, search_text) on public.stories to anon;
grant all on public.sections, public.places, public.stories to service_role;

create policy "everyone sees sections" on public.sections for select to anon, authenticated using (true);
create policy "everyone sees places" on public.places for select to anon, authenticated using (true);
create policy "readers see published stories" on public.stories for select to anon
  using (status = 'published' and publish_at <= now());

-- Every word must appear in the story, or in the name of its place or section.
create function public.search_stories(q text) returns table (id bigint)
language sql stable security invoker set search_path = '' as $$
  with words as (
    select distinct w from regexp_split_to_table(lower(replace(normalize(left(coalesce(q, ''), 80), NFD), U&'\093C', '')), '\s+') w where w <> ''
  )
  select s.id from public.stories s
  join public.sections c on c.id = s.section_id left join public.places p on p.id = s.place_id
  where exists (select 1 from words) and not exists (
    select 1 from words where position(w in s.search_text || ' ' || lower(replace(normalize(c.name_hi || ' ' || c.name_en || coalesce(' ' || p.name_hi || ' ' || p.name_en, ''), NFD), U&'\093C', ''))) = 0
  )
  order by s.publish_at desc, s.id desc limit 40
$$;
revoke all on function public.search_stories(text) from public, authenticated;
grant execute on function public.search_stories(text) to anon, service_role;
