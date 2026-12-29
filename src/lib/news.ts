import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connected } from "./env";
import { to, type Lang } from "./site-text";
import { asReader } from "./supabase/server";

// Everything readers see about stories comes from here. The database shows a
// story only after its time, and each list is read again every minute, so a
// scheduled story opens by itself.
export const NEWS_TAG = "news";
const YEAR = 31_536_000;
const COLUMNS = "id, kind, section_id, place_id, publish_at, updated_at, lead, breaking, title_hi, summary_hi, title_en, summary_en, english_checked, cover_url, cover_pos, cover_alt_hi, cover_alt_en, figure_hi, figure_en, figure_note_hi, figure_note_en, youtube_id, sections(name_hi, name_en), places(name_hi, name_en)";

type Name = { name_hi: string; name_en: string };
type Row = {
  id: number; kind: "story" | "video"; section_id: string; place_id: string | null; publish_at: string; updated_at: string; lead: number | null; breaking: boolean; english_checked: boolean;
  title_hi: string; summary_hi: string; title_en: string; summary_en: string; cover_url: string | null; cover_pos: string; cover_alt_hi: string; cover_alt_en: string;
  figure_hi: string; figure_en: string; figure_note_hi: string; figure_note_en: string; youtube_id: string | null; sections: Name; places: Name | null;
};
export type Story = {
  id: number; href: string; kind: "story" | "video"; sectionId: string; placeId: string | null; label: string; title: string; sub: string; img: string | null; pos: string; alt: string;
  figure: string; figureNote: string; youtube: string | null; lead: number | null; breaking: boolean; at: string; date: string;
  /** False on the English site when only the Hindi text is ready. */
  translated: boolean;
};
export type FullStory = Story & { body: { head: boolean; text: string }[]; updated: string };

/** Story links read "12-gem-show-opens". Only the number matters. */
export const slugOf = (r: { id: number; title_en: string }) => {
  const words = r.title_en.normalize("NFKD").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${r.id}${words ? "-" + words.slice(0, 60).replace(/-[^-]*$/, (cut) => (words.length > 60 ? "" : cut)) : ""}`;
};
export const dateText = (iso: string, lang: Lang) => new Intl.DateTimeFormat(lang === "hi" ? "hi-IN-u-nu-latn" : "en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(iso));

function show(r: Row, lang: Lang): Story {
  const en = lang === "en" && r.english_checked, n = lang === "en" ? "name_en" : "name_hi";
  return {
    id: r.id, href: to(lang, `/news/${slugOf(r)}`), kind: r.kind, sectionId: r.section_id, placeId: r.place_id, label: r.places?.[n] ?? r.sections[n],
    title: en ? r.title_en : r.title_hi, sub: en ? r.summary_en : r.summary_hi, translated: lang === "hi" || en,
    img: r.cover_url ?? (r.youtube_id ? `https://i.ytimg.com/vi/${r.youtube_id}/hqdefault.jpg` : null), pos: r.cover_pos, alt: en ? r.cover_alt_en : r.cover_alt_hi,
    figure: en ? r.figure_en : r.figure_hi, figureNote: en ? r.figure_note_en : r.figure_note_hi, youtube: r.youtube_id, lead: r.lead, breaking: r.breaking, at: r.publish_at, date: dateText(r.publish_at, lang),
  };
}

const building = () => process.env.NEXT_PHASE === "phase-production-build";
/** While building, a sleeping database must not stop a release. Live, we throw, so the page already in the cache stays up. */
function orThrow<T>(result: { data: unknown; error: { message: string } | null }, empty: T): T {
  if (!result.error) return (result.data ?? empty) as T;
  if (building()) return empty;
  throw new Error("Could not read stories: " + result.error.message);
}

const live = (revalidate: number) => { cacheTag(NEWS_TAG); cacheLife({ stale: 60, revalidate, expire: YEAR }); };

export type Front = { leads: Story[]; ticker: Story[]; rajasthan: Story[]; videos: Story[]; market: Story[]; health: Story[]; editorial: Story | null };

export async function frontPage(lang: Lang): Promise<Front> {
  "use cache";
  live(60);
  const rows = connected ? orThrow<Row[]>(await asReader().from("stories").select(COLUMNS).order("publish_at", { ascending: false }).order("id", { ascending: false }).limit(120), []) : [];
  const all = rows.map((r) => show(r, lang)), stories = all.filter((s) => s.kind === "story"), pictured = stories.filter((s) => s.img && s.sectionId === "rajasthan");
  const chosen = stories.filter((s) => s.lead && s.img).sort((a, b) => a.lead! - b.lead! || b.at.localeCompare(a.at)).slice(0, 5);
  const leads = chosen.length ? chosen : pictured.slice(0, 4), shown = new Set(leads.slice(0, 3).map((s) => s.id));
  const of = (id: string, most: number) => stories.filter((s) => s.sectionId === id).slice(0, most);
  const breaking = all.filter((s) => s.breaking);
  return {
    leads, ticker: (breaking.length ? breaking : all).slice(0, 10),
    rajasthan: of("rajasthan", 40).filter((s) => !shown.has(s.id)), videos: all.filter((s) => s.kind === "video").slice(0, 7),
    market: of("market", 6), health: of("health", 4), editorial: of("editorial", 1)[0] ?? null,
  };
}

export const PAGE_SIZE = 18;
export type ListFilter = { section?: string; place?: string; kind?: "video" };

/** Newest stories of a section, a place, or all videos. `before` is the last story already on the page. */
export async function listStories(lang: Lang, filter: ListFilter, before?: { at: string; id: number }): Promise<Story[]> {
  "use cache";
  live(60);
  if (!connected) return [];
  let query = asReader().from("stories").select(COLUMNS).order("publish_at", { ascending: false }).order("id", { ascending: false }).limit(PAGE_SIZE);
  if (filter.section) query = query.eq("section_id", filter.section);
  if (filter.place) query = query.eq("place_id", filter.place);
  if (filter.kind) query = query.eq("kind", filter.kind);
  if (before) query = query.or(`publish_at.lt."${before.at}",and(publish_at.eq."${before.at}",id.lt.${before.id})`);
  return orThrow<Row[]>(await query, []).map((r) => show(r, lang));
}

export async function oneStory(lang: Lang, id: number): Promise<FullStory | null> {
  "use cache";
  live(300);
  if (!connected) return null;
  const r = orThrow<(Row & { body_hi: string; body_en: string }) | null>(await asReader().from("stories").select(`${COLUMNS}, body_hi, body_en`).eq("id", id).maybeSingle(), null);
  if (!r) return null;
  const s = show(r, lang), text = lang === "en" && s.translated ? r.body_en : r.body_hi;
  return { ...s, updated: r.updated_at, body: text.split(/\r?\n\s*\r?\n/).map((p) => p.trim()).filter(Boolean).map((p) => ({ head: p.startsWith("## "), text: p.replace(/^## /, "") })) };
}

export type Topic = { id: string; name: string };
export async function topics(lang: Lang): Promise<{ sections: Topic[]; places: Topic[] }> {
  "use cache";
  live(3600);
  if (!connected) return { sections: [], places: [] };
  const read = async (table: "sections" | "places") => orThrow<({ id: string } & Name)[]>(await asReader().from(table).select("id, name_hi, name_en").order("sort"), []).map((r) => ({ id: r.id, name: lang === "hi" ? r.name_hi : r.name_en }));
  const [sections, places] = await Promise.all([read("sections"), read("places")]);
  return { sections, places };
}

export async function searchStories(lang: Lang, words: string): Promise<Story[]> {
  "use cache";
  live(60);
  const q = words.trim();
  if (!connected || !q) return [];
  const db = asReader(), ids = orThrow<{ id: number }[]>(await db.rpc("search_stories", { q }), []).map((r) => r.id);
  if (!ids.length) return [];
  return orThrow<Row[]>(await db.from("stories").select(COLUMNS).in("id", ids).order("publish_at", { ascending: false }).order("id", { ascending: false }), []).map((r) => show(r, lang));
}

/** Every address on the site, for search engines. */
export async function allLinks(): Promise<{ slug: string; updated: string }[]> {
  "use cache";
  live(3600);
  if (!connected) return [];
  return orThrow<{ id: number; title_en: string; updated_at: string }[]>(await asReader().from("stories").select("id, title_en, updated_at").order("publish_at", { ascending: false }).limit(1000), []).map((r) => ({ slug: slugOf(r), updated: r.updated_at }));
}
