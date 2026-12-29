import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connected } from "./env";
import { NEWS_TAG } from "./news-tag";
import { siteText, to, type Lang } from "./site-text";
import { asReader } from "./supabase/server";

// Everything readers see about the e-paper comes from here.
export type PaperPage = { src: string; small: string; w: number; h: number };
export type Issue = { slug: string; href: string; day: string; date: string; short: string; number: string; pages: PaperPage[] };
type Row = { day: string; edition: number; volume: number | null; number: string; pages: PaperPage[] };

export const issueSlug = (r: { day: string; edition: number }) => `${r.day}${r.edition > 1 ? `-${r.edition}` : ""}`;
const local = (lang: Lang) => (lang === "hi" ? "hi-IN-u-nu-latn" : "en-IN");
const text = (day: string, lang: Lang, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(local(lang), { ...o, timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
const show = (r: Row, lang: Lang): Issue => ({
  slug: issueSlug(r), href: to(lang, `/epaper/${issueSlug(r)}`), day: r.day, date: text(r.day, lang, { weekday: "long", day: "numeric", month: "long", year: "numeric" }), short: text(r.day, lang, { day: "numeric", month: "short", year: "numeric" }),
  number: [r.volume && siteText(lang).volume(r.volume), r.number && siteText(lang).issueNo(r.number)].filter(Boolean).join(", "), pages: r.pages,
});

/** Newest issues first, by the date printed on them. */
export async function listIssues(lang: Lang, most = 12): Promise<Issue[]> {
  "use cache";
  cacheTag(NEWS_TAG); cacheLife({ stale: 60, revalidate: 60, expire: 31_536_000 });
  if (!connected) return [];
  const { data, error } = await asReader().from("issues").select("day, edition, volume, number, pages").order("day", { ascending: false }).order("edition").limit(most);
  if (error) { if (process.env.NEXT_PHASE === "phase-production-build") return []; throw new Error("Could not read issues: " + error.message); }
  return (data as Row[]).map((r) => show(r, lang));
}

export async function oneIssue(lang: Lang, slug: string): Promise<Issue | null> {
  "use cache";
  cacheTag(NEWS_TAG); cacheLife({ stale: 60, revalidate: 60, expire: 31_536_000 });
  const m = /^(\d{4}-\d\d-\d\d)(?:-([2-9]))?$/.exec(slug);
  if (!connected || !m || Number.isNaN(Date.parse(m[1]))) return null;
  const { data, error } = await asReader().from("issues").select("day, edition, volume, number, pages").eq("day", m[1]).eq("edition", Number(m[2] ?? 1)).maybeSingle();
  if (error) { if (process.env.NEXT_PHASE === "phase-production-build") return null; throw new Error("Could not read the issue: " + error.message); }
  return data ? show(data as Row, lang) : null;
}
