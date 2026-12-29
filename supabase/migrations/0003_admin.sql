-- Highway Sandesh, step 3: staff rights for stories, front page control,
-- information pages, read counts and storage clean-up.

-- Stories: reporters send stories for review; editors and owners publish.
do $$
declare c text;
begin
  for c in select conname from pg_constraint where conrelid = 'public.stories'::regclass and contype = 'c'
    and pg_get_constraintdef(oid) like '%status%' loop
    execute format('alter table public.stories drop constraint %I', c);
  end loop;
end $$;
alter table public.stories
  add constraint stories_status check (status in ('draft', 'review', 'published')),
  add constraint stories_time check (status <> 'published' or publish_at is not null),
  add column updated_by uuid references public.profiles (id) on delete set null,
  add column gallery text[] not null default '{}' check (cardinality(gallery) <= 12 and array_position(gallery, null) is null
    and (cardinality(gallery) = 0 or array_to_string(gallery, ' ') ~ '^https://[^\s"<>]+( https://[^\s"<>]+)*$'));
create index stories_newest on public.stories (created_at desc);
grant select (gallery) on public.stories to anon;

grant select, delete on public.stories to authenticated;
grant insert (kind, origin, section_id, place_id, status, publish_at, breaking, title_hi, summary_hi, body_hi, title_en, summary_en, body_en, english_checked,
  cover_url, cover_pos, cover_alt_hi, cover_alt_en, gallery, figure_hi, figure_en, figure_note_hi, figure_note_en, youtube_id, created_by) on public.stories to authenticated;
grant update (kind, section_id, place_id, status, publish_at, lead, breaking, title_hi, summary_hi, body_hi, title_en, summary_en, body_en, english_checked,
  cover_url, cover_pos, cover_alt_hi, cover_alt_en, gallery, figure_hi, figure_en, figure_note_hi, figure_note_en, youtube_id) on public.stories to authenticated;

create function private.can_publish() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select private.my_role()) in ('owner', 'editor'), false)
$$;
revoke all on function private.can_publish() from public;
grant execute on function private.can_publish() to authenticated;

create policy "staff see stories" on public.stories for select to authenticated using ((select private.my_role()) is not null);
create policy "staff write stories" on public.stories for insert to authenticated with check (
  created_by = (select auth.uid()) and ((select private.can_publish())
    or ((select private.my_role()) = 'reporter' and status <> 'published' and lead is null and not breaking and not english_checked)));
create policy "editors change stories, reporters their own unpublished ones" on public.stories for update to authenticated
  using ((select private.can_publish()) or ((select private.my_role()) = 'reporter' and created_by = (select auth.uid()) and status <> 'published'))
  with check ((select private.can_publish()) or ((select private.my_role()) = 'reporter' and created_by = (select auth.uid()) and status <> 'published'
    and lead is null and not breaking and not english_checked));
create policy "editors remove stories, reporters their own unpublished ones" on public.stories for delete to authenticated
  using ((select private.can_publish()) or ((select private.my_role()) = 'reporter' and created_by = (select auth.uid()) and status <> 'published'));

create function private.touch_story() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  new.updated_by := coalesce((select auth.uid()), old.updated_by);
  return new;
end $$;
create trigger touch_story before update on public.stories for each row execute function private.touch_story();

create function private.log_story() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    insert into public.activity (actor, action, detail) values ((select auth.uid()), 'story.deleted', jsonb_build_object('title', left(old.title_hi, 120)));
  elsif new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    insert into public.activity (actor, action, detail) values ((select auth.uid()), 'story.published', jsonb_build_object('id', new.id, 'title', left(new.title_hi, 120)));
  elsif new.status = 'review' and (tg_op = 'INSERT' or old.status <> 'review') then
    insert into public.activity (actor, action, detail) values ((select auth.uid()), 'story.sent', jsonb_build_object('id', new.id, 'title', left(new.title_hi, 120)));
  end if;
  return coalesce(new, old);
end $$;
revoke all on function private.touch_story(), private.log_story() from public;
create trigger log_story after insert or delete or update of status on public.stories for each row execute function private.log_story();

grant insert (id, name_hi, name_en, sort) on public.places to authenticated;
create policy "editors add places" on public.places for insert to authenticated with check ((select private.can_publish()));

-- Front page: the order, names and switches of the parts, and the alert line.
create table public.front_settings (
  id boolean primary key default true check (id),
  settings jsonb not null default '{}' check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) < 8192),
  alert_hi text not null default '' check (char_length(alert_hi) <= 200),
  alert_en text not null default '' check (char_length(alert_en) <= 200),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.front_settings (id) values (true);

-- Saves the whole front page in one go: all of it, or nothing.
create function public.save_front(new_settings jsonb, lead_ids bigint[]) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if cardinality(lead_ids) > 5 then raise exception 'too_many_leads'; end if;
  -- Supabase refuses updates without a "where" for app requests.
  update public.front_settings set settings = new_settings, updated_by = (select auth.uid()), updated_at = now() where id;
  if not found then raise exception 'not_allowed' using errcode = '42501'; end if;
  update public.stories set lead = null where lead is not null and not (id = any (lead_ids));
  update public.stories s set lead = l.n from unnest(lead_ids) with ordinality l(id, n) where s.id = l.id and s.lead is distinct from l.n;
end $$;
revoke all on function public.save_front(jsonb, bigint[]) from public, anon;
grant execute on function public.save_front(jsonb, bigint[]) to authenticated;

-- Information pages (about, privacy, terms, complaints).
create table public.pages (
  id text primary key check (id ~ '^[a-z]{3,20}$'),
  title_hi text not null check (char_length(title_hi) between 1 and 80),
  title_en text not null check (char_length(title_en) between 1 and 80),
  body_hi text not null default '' check (char_length(body_hi) <= 40000),
  body_en text not null default '' check (char_length(body_en) <= 40000),
  -- True while the text is a sample that the client has not confirmed.
  sample boolean not null default true,
  sort smallint not null default 0,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

-- Reads per story per day. No names, addresses or devices are kept.
create table public.story_views (
  story_id bigint not null references public.stories (id) on delete cascade,
  day date not null,
  views integer not null default 1,
  primary key (story_id, day)
);
create index story_views_day on public.story_views (day);
create function public.count_view(story bigint) returns void
language sql security definer set search_path = '' as $$
  insert into public.story_views (story_id, day)
  select s.id, (now() at time zone 'Asia/Kolkata')::date from public.stories s where s.id = story and s.status = 'published' and s.publish_at <= now()
  on conflict (story_id, day) do update set views = public.story_views.views + 1
$$;
revoke all on function public.count_view(bigint) from public, authenticated;
grant execute on function public.count_view(bigint) to anon, service_role;

-- Files: photos that no story uses can be removed to free space.
create function private.photo_used(link text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.stories where cover_url = link or link = any (gallery))
$$;
revoke all on function private.photo_used(text) from public;
grant execute on function private.photo_used(text) to authenticated;
grant delete on public.media to authenticated;
create policy "editors remove unused photos" on public.media for delete to authenticated
  using ((select private.can_publish()) and kind = 'photo' and not private.photo_used(url));

create function public.unused_photos() returns table (id uuid, url text, bytes integer, created_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select m.id, m.url, m.bytes, m.created_at from public.media m
  where m.kind = 'photo' and m.created_at < now() - interval '1 day' and not private.photo_used(m.url) order by m.bytes desc limit 200
$$;
create function public.storage_use() returns table (kind text, files bigint, bytes bigint)
language sql stable security invoker set search_path = '' as $$ select m.kind, count(*), sum(m.bytes)::bigint from public.media m group by m.kind $$;
revoke all on function public.unused_photos(), public.storage_use() from public, anon;
grant execute on function public.unused_photos(), public.storage_use() to authenticated;

-- Access rules for the new tables.
alter table public.front_settings enable row level security;
alter table public.pages enable row level security;
alter table public.story_views enable row level security;
revoke all on public.front_settings, public.pages, public.story_views from anon, authenticated;
grant select (id, settings, alert_hi, alert_en) on public.front_settings to anon;
grant select (id, title_hi, title_en, body_hi, body_en, sample, sort, updated_at) on public.pages to anon;
grant select on public.front_settings, public.pages, public.story_views to authenticated;
grant update (settings, alert_hi, alert_en, updated_by, updated_at) on public.front_settings to authenticated;
grant update (title_hi, title_en, body_hi, body_en, sample, updated_by, updated_at) on public.pages to authenticated;
grant all on public.front_settings, public.pages, public.story_views to service_role;
create policy "everyone sees the front page plan" on public.front_settings for select to anon using (true);
create policy "staff see the front page plan" on public.front_settings for select to authenticated using ((select private.my_role()) is not null);
create policy "editors change the front page plan" on public.front_settings for update to authenticated using ((select private.can_publish())) with check ((select private.can_publish()));
create policy "everyone sees pages" on public.pages for select to anon using (true);
create policy "staff see pages" on public.pages for select to authenticated using ((select private.my_role()) is not null);
create policy "owner changes pages" on public.pages for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "staff see reads" on public.story_views for select to authenticated using ((select private.my_role()) is not null);

-- Starting text. It is a sample until the client confirms it.
insert into public.pages (id, title_hi, title_en, body_hi, body_en, sort) values
  ('about', 'हमारे बारे में', 'About us', 'हाईवे संदेश जयपुर से प्रकाशित हिंदी अखबार है। हम राजस्थान, परिवहन जगत, बाज़ार और सेहत से जुड़ी खबरें पाठकों तक पहुंचाते हैं। अखबार अब इस वेबसाइट पर हिंदी और अंग्रेजी में भी पढ़ा जा सकता है।

## प्रकाशन की जानकारी

सम्पादक: गौतम सुखीजा

आरएनआई नंबर: RAJBIL/2012/68344

## हमसे मिलें

प्लाट नं. एच-21, एफ 2 ए, फर्स्ट फ्लोर, कुबेर, भगत सिंह मार्ग, सी-स्कीम, जयपुर-302001

फोन: 9251439001, 9829095933

ईमेल: highwaysandeshjpr@gmail.com', 'Highway Sandesh is a Hindi newspaper published from Jaipur. We bring readers news about Rajasthan, the transport trade, markets and health. The paper can now also be read on this website in Hindi and English.

## Publication details

Editor: Gautam Sukhija

RNI number: RAJBIL/2012/68344

## Visit or contact us

Plot No. H-21, F 2 A, First Floor, Kuber, Bhagat Singh Marg, C-Scheme, Jaipur 302001

Phone: 9251439001, 9829095933

Email: highwaysandeshjpr@gmail.com', 1),
  ('privacy', 'गोपनीयता नीति', 'Privacy policy', 'यह पेज बताता है कि वेबसाइट पढ़ते समय आपकी कौन सी जानकारी इस्तेमाल होती है।

## खबरें पढ़ने के लिए खाता नहीं चाहिए

खबरें पढ़ने के लिए हम आपसे नाम, फोन नंबर या ईमेल नहीं मांगते।

## आपके फोन या कंप्यूटर में क्या रहता है

सहेजी हुई खबरें, हल्का या डार्क मोड और आवाज की पसंद आपके अपने फोन या कंप्यूटर में रहती है। यह हमें नहीं भेजी जाती।

## पढ़ने की गिनती

हम गिनते हैं कि किसी खबर को एक दिन में कितनी बार खोला गया। इस गिनती में आपका नाम या पहचान नहीं होती।

## दूसरी सेवाएं

वेबसाइट चलाने वाली कंपनियां सुरक्षा के लिए आईपी एड्रेस जैसी तकनीकी जानकारी कुछ समय रख सकती हैं। वीडियो चलाने पर YouTube और भेजने का बटन दबाने पर WhatsApp खुलता है। वहां उनकी अपनी नीति लागू होती है।

## सवाल पूछें

ईमेल करें: highwaysandeshjpr@gmail.com', 'This page explains what information is used when you read this website.

## No account is needed to read

We do not ask for your name, phone number or email to read the news.

## What stays on your phone or computer

Saved stories, light or dark mode and your sound choice stay on your own phone or computer. They are not sent to us.

## Counting reads

We count how many times a story is opened in a day. The count does not include your name or identity.

## Other services

The companies that run the website may keep technical details, such as IP addresses, for a time for security. Playing a video opens YouTube, and the share button opens WhatsApp. Their own policies apply there.

## Questions

Email: highwaysandeshjpr@gmail.com', 2),
  ('terms', 'नियम और शर्तें', 'Terms and conditions', 'इस वेबसाइट को पढ़कर आप नीचे लिखे नियम मानते हैं।

## खबरों और फोटो का इस्तेमाल

आप खबरों का लिंक साझा कर सकते हैं। पूरी खबर, फोटो या ई-पेपर को कहीं और छापने से पहले हाईवे संदेश की लिखित अनुमति लें।

## जानकारी की सटीकता

हम सही खबर देने की पूरी कोशिश करते हैं। गलती मिले तो हमें बताएं, हम जांच कर सुधार करेंगे।

## बाज़ार और सेहत की खबरें

ये खबरें सिर्फ जानकारी के लिए हैं। पैसे लगाने या इलाज का फैसला लेने से पहले विशेषज्ञ से सलाह लें।

## विज्ञापन और बाहरी लिंक

विज्ञापन में किए गए दावों की जिम्मेदारी विज्ञापन देने वाले की है। दूसरी वेबसाइटों की सामग्री पर हमारा नियंत्रण नहीं है।', 'By reading this website you accept the terms below.

## Using our stories and photos

You may share links to our stories. Get written permission from Highway Sandesh before you publish a full story, photo or the e-paper anywhere else.

## Accuracy

We do our best to report correctly. If you find a mistake, tell us and we will check and correct it.

## Market and health stories

These stories are for information only. Speak to an expert before you invest money or make a decision about treatment.

## Advertisements and outside links

Advertisers are responsible for the claims in their advertisements. We do not control what other websites publish.', 3),
  ('complaints', 'शिकायत और सुधार', 'Complaints and corrections', 'किसी खबर में गलती दिखे या कोई शिकायत हो तो हमें लिखें।

## शिकायत कैसे भेजें

ईमेल करें: highwaysandeshjpr@gmail.com

फोन करें: 9251439001, 9829095933

## क्या लिखें

खबर का लिंक या अखबार की तारीख और पेज नंबर, गलती क्या है, सही जानकारी क्या है, और आपका नाम व फोन नंबर।

## आगे क्या होगा

सम्पादकीय टीम शिकायत की जांच करेगी। गलती मिलने पर खबर सुधारी जाएगी और आपको बताया जाएगा।

## शिकायत अधिकारी

नाम और जवाब देने की समय सीमा: क्लाइंट से मिलने पर यहां जोड़ी जाएगी।', 'Write to us if you find a mistake in a story or have a complaint.

## How to send a complaint

Email: highwaysandeshjpr@gmail.com

Phone: 9251439001, 9829095933

## What to include

The link to the story, or the date and page number of the paper; what is wrong; the correct information; and your name and phone number.

## What happens next

The editorial team will check the complaint. If there is a mistake, the story will be corrected and you will be told.

## Complaints officer

Name and reply time: to be added once the client provides them.', 4);
