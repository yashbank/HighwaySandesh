import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { PhotoCard } from "@/components/site/Cards";
import { CountView } from "@/components/site/CountView";
import { FrontPage } from "@/components/site/FrontPage";
import { Icon } from "@/components/site/Icon";
import { MoreStories } from "@/components/site/MoreStories";
import { PaperReader } from "@/components/site/PaperReader";
import { SavedList } from "@/components/site/SavedList";
import { Shell } from "@/components/site/Shell";
import { ReadingRoad, StoryTools } from "@/components/site/StoryTools";
import { YouTubeBox } from "@/components/site/YouTubeBox";
import { LAUNCHED, SITE_URL } from "@/lib/env";
import { listIssues, oneIssue, type Issue } from "@/lib/issues";
import { allLinks, frontPage, infoPages, listStories, oneStory, PAGE_SIZE, searchStories, topics, type ListFilter, type Story } from "@/lib/news";
import { langOf, siteText, to, type Lang } from "@/lib/site-text";
import { liveTheme } from "@/lib/theme/live";
import { logoOf } from "@/lib/theme/settings";

// Hindi pages live at /, English pages at /en. Both use the pages below.

async function Frame({ lang, path, children }: { lang: Lang; path: string; children: React.ReactNode }) {
  const [theme, front, pages] = await Promise.all([liveTheme(), frontPage(lang), infoPages(lang)]);
  return <Shell lang={lang} path={path} logo={logoOf(theme).logo} soundAllowed={theme.sound} videos={front.videos.length > 0} pages={pages.map(({ id, title }) => ({ id, title }))}>{children}</Shell>;
}

const pageMeta = (lang: Lang, path: string, title: string, description?: string): Metadata => ({
  title: `${title} | ${siteText(lang).name}`, description,
  alternates: { canonical: to(lang, path), languages: { hi: path, en: to("en", path) } },
});

export async function Home({ lang }: { lang: Lang }) {
  const [data, { places }] = await Promise.all([frontPage(lang), topics(lang)]);
  return <Frame lang={lang} path="/"><FrontPage lang={lang} data={data} places={places} /></Frame>;
}

// Stories --------------------------------------------------------------------
type SlugParams = Promise<{ slug: string }>;
const idOf = (slug: string) => { const n = Number(/^(\d{1,15})(-|$)/.exec(slug)?.[1]); return Number.isSafeInteger(n) && n > 0 ? n : 0; };
/** Built ahead of time; every other story is made on its first visit. */
export const storySlugs = async () => { const all = (await allLinks()).slice(0, 30).map((l) => ({ slug: l.slug })); return all.length ? all : [{ slug: "0" }]; };

export async function storyMeta(lang: Lang, params: SlugParams): Promise<Metadata> {
  const id = idOf((await params).slug), s = id ? await oneStory(lang, id) : null;
  if (!s) return { title: siteText(lang).missing, robots: { index: false } };
  const path = lang === "en" ? s.href.slice(3) : s.href;
  return {
    ...pageMeta(lang, path, s.title, s.sub || undefined),
    openGraph: { type: "article", title: s.title, description: s.sub || undefined, url: s.href, siteName: siteText(lang).name, locale: lang === "hi" ? "hi_IN" : "en_IN", publishedTime: s.at, modifiedTime: s.updated, images: s.img ? [{ url: s.img, alt: s.alt }] : undefined },
    twitter: { card: "summary_large_image" },
    // The Hindi page is the one to list while a story has no English text.
    ...(LAUNCHED && !s.translated ? { robots: { index: false, follow: true } } : {}),
  };
}

export async function StoryPage({ lang, params }: { lang: Lang; params: SlugParams }) {
  const { slug } = await params, id = idOf(slug), s = id ? await oneStory(lang, id) : null;
  if (!s) notFound();
  if (!s.href.endsWith(`/${slug}`)) permanentRedirect(s.href);
  const t = siteText(lang), others = (await frontAndNear(lang, s)).filter((o) => o.id !== s.id).slice(0, 5), hi = langOf(s);
  const facts = { "@context": "https://schema.org", "@type": "NewsArticle", headline: s.title, datePublished: s.at, dateModified: s.updated, inLanguage: s.translated ? lang : "hi", image: s.img ? [new URL(s.img, SITE_URL).href] : undefined, author: { "@type": "Organization", name: siteText("en").name }, publisher: { "@type": "Organization", name: siteText("en").name } };
  return (
    <Frame lang={lang} path={lang === "en" ? s.href.slice(3) : s.href}>
      <ReadingRoad />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(facts).replace(/</g, "\\u003c") }} />
      <article className="story up">
        <div style={{ maxWidth: 980 }}>
          <p style={{ margin: "0 0 12px", fontWeight: 600 }}><Link href={to(lang, s.placeId ? `/place/${s.placeId}` : `/section/${s.sectionId}`)} style={{ display: "inline-block", background: "var(--red)", color: "#fff", padding: "4px 14px" }}>{s.label}</Link></p>
          {!s.translated && <p style={{ margin: "0 0 12px", color: "var(--mut)" }}>{t.onlyHindi}</p>}
          <h1 className="r" lang={hi}>{s.title}</h1>
          {s.sub && <p className="lede" lang={hi}>{s.sub}</p>}
        </div>
        <div className="bar"><span style={{ color: "var(--mut)" }}>{t.by} | <time dateTime={s.at}>{s.date}</time></span><StoryTools key={s.id} lang={s.translated ? lang : "hi"} item={{ id: s.id, title: s.title, label: s.label, href: s.href, img: s.img }} spoken={[s.title, s.sub, ...s.body.map((p) => p.text)].filter(Boolean)} /></div>
        <div className="cols">
          <div>
            {s.youtube ? <YouTubeBox id={s.youtube} title={s.title} img={s.img} label={t.play} /> : s.img && <figure style={{ margin: "0 0 28px" }}><img src={s.img} alt={s.alt} fetchPriority="high" style={{ display: "block", width: "100%", maxHeight: 560, objectFit: "cover", objectPosition: s.pos }} />{s.alt && <figcaption lang={hi} style={{ marginTop: 10, color: "var(--mut)", fontSize: 16 }}>{s.alt}</figcaption>}</figure>}
            <div className="text" lang={hi}>{s.body.map((p, i) => (p.head ? <h2 key={i} className="d">{p.text}</h2> : <p key={i}>{p.text}</p>))}</div>
            {s.gallery.length > 0 && <section aria-label={t.photos} className="grid" style={{ marginTop: 12 }}>{s.gallery.map((g) => <a key={g} href={g} target="_blank" rel="noopener" className="ph"><img src={g} alt={s.title} loading="lazy" /></a>)}</section>}
            <CountView id={s.id} />
          </div>
          <aside style={{ display: "flex", flexDirection: "column", gap: 28 }}>
            {s.figure && <div lang={hi} style={{ background: "var(--gold)", color: "#141414", padding: "26px 28px" }}><strong className="d" style={{ display: "block", fontSize: s.figure.length > 7 ? 48 : 72, lineHeight: 1.05, fontWeight: 800 }}>{s.figure}</strong>{s.figureNote && <span style={{ fontSize: 18 }}>{s.figureNote}</span>}</div>}
            {others.length > 0 && <div><h2 className="d" style={{ margin: "0 0 6px", fontSize: 28, fontWeight: 700 }}>{t.more}</h2>{others.map((o) => <Link key={o.id} className="mini" href={o.href}>{o.img && <img src={o.img} alt="" loading="lazy" style={{ objectPosition: o.pos }} />}<h3 className="d link" lang={langOf(o)}>{o.title}</h3></Link>)}</div>}
          </aside>
        </div>
      </article>
    </Frame>
  );
}

/** Stories from the same place or section first, then the newest ones. */
async function frontAndNear(lang: Lang, s: Story) {
  const near = await listStories(lang, s.placeId ? { place: s.placeId } : { section: s.sectionId });
  const newest = near.length > 5 ? [] : await listStories(lang, { section: "rajasthan" });
  return [...near, ...newest].filter((x, i, all) => all.findIndex((o) => o.id === x.id) === i);
}

// Lists ----------------------------------------------------------------------
type IdParams = Promise<{ id: string }>;
const ids = (key: "sections" | "places") => async () => { const all = (await topics("hi"))[key].map((s) => ({ id: s.id })); return all.length ? all : [{ id: "none" }]; };
export const sectionIds = ids("sections"), placeIds = ids("places");

export async function topicMeta(lang: Lang, kind: "section" | "place", params: IdParams): Promise<Metadata> {
  const { id } = await params, topic = (await topics(lang))[`${kind}s`].find((s) => s.id === id);
  return topic ? pageMeta(lang, `/${kind}/${id}`, topic.name) : { title: siteText(lang).missing, robots: { index: false } };
}

export async function TopicPage({ lang, kind, params }: { lang: Lang; kind: "section" | "place"; params: IdParams }) {
  const { id } = await params, all = await topics(lang), topic = all[`${kind}s`].find((s) => s.id === id);
  if (!topic) notFound();
  const pills = kind === "place" || id === "rajasthan";
  return (
    <ListPage lang={lang} path={`/${kind}/${id}`} title={topic.name} filter={{ [kind]: id }} query={`${kind}=${id}`}>
      {pills && <nav className="pills" aria-label={siteText(lang).rajasthan}><Link className="pill" href={to(lang, "/section/rajasthan")} aria-current={kind === "section" ? "page" : undefined}>{siteText(lang).all}</Link>{all.places.map((p) => <Link key={p.id} className="pill" href={to(lang, `/place/${p.id}`)} aria-current={kind === "place" && p.id === id ? "page" : undefined}>{p.name}</Link>)}</nav>}
    </ListPage>
  );
}
export const VideosPage = ({ lang }: { lang: Lang }) => <ListPage lang={lang} path="/videos" title={siteText(lang).video} filter={{ kind: "video" }} query="kind=video" />;
export const videosMeta = (lang: Lang) => pageMeta(lang, "/videos", siteText(lang).video);

/** A kind word and a way onward when a page has nothing to show yet. */
function Empty({ lang, video }: { lang: Lang; video: boolean }) {
  const t = siteText(lang);
  return (
    <div className="empty">
      <span className="pl" aria-hidden="true"><Icon name={video ? "video" : "news"} size={34} /></span>
      <h2 className="d">{video ? t.noVideos : t.none}</h2>
      <p>{video ? t.noVideosText : t.noneText}</p>
      <div><Link className="bt red" href={to(lang, "/")}>{t.readNews}</Link><Link className="bt" href={to(lang, "/epaper")}>{t.epaper}</Link></div>
    </div>
  );
}

async function ListPage({ lang, path, title, filter, query, children }: { lang: Lang; path: string; title: string; filter: ListFilter; query: string; children?: React.ReactNode }) {
  const list = await listStories(lang, filter), last = list.at(-1);
  return (
    <Frame lang={lang} path={path}>
      <div className="wrap" style={{ paddingBlock: "48px 72px" }}>
        <div className="hd"><h1 className="r">{title}</h1>{children}</div>
        {list.length ? <div className="grid">{list.map((s) => <PhotoCard key={s.id} story={s} className="" heading="h2" />)}</div> : <Empty lang={lang} video={filter.kind === "video"} />}
        {last && list.length === PAGE_SIZE && <MoreStories key={path} lang={lang} query={query} last={{ at: last.at, id: last.id }} size={PAGE_SIZE} />}
      </div>
    </Frame>
  );
}

// E-paper --------------------------------------------------------------------
type DateParams = Promise<{ date: string }>;
/** The newest issues are built ahead of time; older ones on their first visit. */
export const issueDates = async () => { const all = (await listIssues("hi")).map((i) => ({ date: i.slug })); return all.length ? all : [{ date: "none" }]; };
export async function paperMeta(lang: Lang, params?: DateParams): Promise<Metadata> {
  const t = siteText(lang), issue = params ? await oneIssue(lang, (await params).date) : (await listIssues(lang))[0];
  if (params && !issue) return { title: t.missing, robots: { index: false } };
  const title = issue ? `${t.epaper}, ${issue.date}` : t.epaper;
  return { ...pageMeta(lang, params ? `/epaper/${issue!.slug}` : "/epaper", title), openGraph: { title: `${title} | ${t.name}`, siteName: t.name, images: issue ? [{ url: issue.pages[0].small }] : undefined }, twitter: { card: "summary_large_image" } };
}
export async function PaperPage({ lang, params }: { lang: Lang; params?: DateParams }) {
  const t = siteText(lang), [recent, theme] = await Promise.all([listIssues(lang), liveTheme()]);
  const issue: Issue | null | undefined = params ? await oneIssue(lang, (await params).date) : recent[0];
  if (params && !issue) notFound();
  if (!issue) return <Frame lang={lang} path="/epaper"><div className="wrap" style={{ paddingBlock: "72px" }}><div className="hd"><h1 className="r">{t.epaper}</h1></div><p style={{ fontSize: 20 }}>{t.noIssues}</p></div></Frame>;
  return <PaperReader key={issue.slug} lang={lang} issue={issue} heading={issue.slug === recent[0]?.slug ? t.paperLatest : t.paperOld} past={recent.map((i) => ({ slug: i.slug, href: i.href, short: i.short, img: i.pages[0].small }))} logo={logoOf(theme).logo} soundAllowed={theme.sound} />;
}
export const papersMeta = (lang: Lang) => pageMeta(lang, "/epaper/all", `${siteText(lang).epaper}: ${siteText(lang).allIssues}`);
export async function PapersPage({ lang }: { lang: Lang }) {
  const t = siteText(lang), all = await listIssues(lang, 400);
  return (
    <Frame lang={lang} path="/epaper/all">
      <div className="wrap" style={{ paddingBlock: "48px 72px" }}>
        <div className="hd"><h1 className="r">{t.allIssues}</h1></div>
        {all.length ? <ul className="papers">{all.map((i) => <li key={i.slug}><Link href={i.href}><img src={i.pages[0].small} alt="" loading="lazy" width={i.pages[0].w} height={i.pages[0].h} /><strong className="d link">{i.date}</strong>{i.number && <span className="mu">{i.number}</span>}</Link></li>)}</ul> : <p style={{ fontSize: 20 }}>{t.noIssues}</p>}
      </div>
    </Frame>
  );
}

// Search and saved -----------------------------------------------------------
type SearchParams = Promise<{ q?: string | string[] }>;
export const searchMeta = (lang: Lang): Metadata => ({ ...pageMeta(lang, "/search", siteText(lang).search), robots: { index: false, follow: true } });
export const savedMeta = (lang: Lang): Metadata => ({ ...pageMeta(lang, "/saved", siteText(lang).savedPage), robots: { index: false, follow: true } });

export function SearchPage({ lang, searchParams }: { lang: Lang; searchParams: SearchParams }) {
  const t = siteText(lang);
  return (
    <Frame lang={lang} path="/search">
      <div className="wrap" style={{ paddingBlock: "48px 72px" }}>
        <div className="hd"><h1 className="r">{t.search}</h1></div>
        <Suspense fallback={<SearchForm lang={lang} q="" />}><Results lang={lang} searchParams={searchParams} /></Suspense>
      </div>
    </Frame>
  );
}
function SearchForm({ lang, q }: { lang: Lang; q: string }) {
  const t = siteText(lang);
  return <form className="find" role="search" action={to(lang, "/search")}><input key={q} type="search" name="q" defaultValue={q} maxLength={80} required placeholder={t.searchHint} aria-label={t.searchHint} enterKeyHint="search" /><button className="bt red" aria-label={t.search} style={{ width: 58, minHeight: 58, borderRadius: 29, padding: 0 }}><Icon name="search" /></button></form>;
}
async function Results({ lang, searchParams }: { lang: Lang; searchParams: SearchParams }) {
  const t = siteText(lang), raw = (await searchParams).q, q = (Array.isArray(raw) ? raw[0] : raw ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const list = q ? await searchStories(lang, q) : [];
  return (
    <>
      <SearchForm lang={lang} q={q} />
      <p role="status" style={{ fontSize: 20, margin: "0 0 24px" }}>{!q ? t.searchStart : list.length ? t.found(list.length) : t.notFound}</p>
      <div className="grid">{list.map((s) => <PhotoCard key={s.id} story={s} className="" heading="h2" />)}</div>
    </>
  );
}

export const SavedPage = ({ lang }: { lang: Lang }) => (
  <Frame lang={lang} path="/saved">
    <div className="wrap" style={{ paddingBlock: "48px 72px" }}><div className="hd"><h1 className="r">{siteText(lang).savedPage}</h1></div><SavedList lang={lang} /></div>
  </Frame>
);

// Information pages ----------------------------------------------------------
export const infoIds = async () => { const all = (await infoPages("hi")).map((p) => ({ id: p.id })); return all.length ? all : [{ id: "none" }]; };
export async function infoMeta(lang: Lang, params: IdParams): Promise<Metadata> {
  const { id } = await params, page = (await infoPages(lang)).find((p) => p.id === id);
  return page ? pageMeta(lang, `/info/${id}`, page.title) : { title: siteText(lang).missing, robots: { index: false } };
}
export async function InfoPage({ lang, params }: { lang: Lang; params: IdParams }) {
  const { id } = await params, page = (await infoPages(lang)).find((p) => p.id === id);
  if (!page) notFound();
  return (
    <Frame lang={lang} path={`/info/${id}`}>
      <div className="story"><h1 className="r">{page.title}</h1>
        {page.sample && <p style={{ display: "inline-block", margin: "0 0 26px", padding: "8px 18px", background: "var(--gold)", color: "#141414", fontWeight: 600 }}>{siteText(lang).sample}</p>}
        <div className="text">{page.body.map((p, i) => (p.head ? <h2 key={i} className="d">{p.text}</h2> : <p key={i}>{p.text}</p>))}</div>
      </div>
    </Frame>
  );
}

export async function Missing({ lang }: { lang: Lang }) {
  const t = siteText(lang);
  return (
    <Frame lang={lang} path="/">
      <div className="wait" style={{ alignContent: "center", gap: 22, padding: 24, textAlign: "center", color: "var(--ink)" }}><p className="r" role="heading" aria-level={1} style={{ fontSize: "clamp(38px, 6vw, 72px)", lineHeight: 1.2 }}>{t.missing}</p><Link className="bt red" href={to(lang, "/")}>{t.goHome}</Link></div>
    </Frame>
  );
}
