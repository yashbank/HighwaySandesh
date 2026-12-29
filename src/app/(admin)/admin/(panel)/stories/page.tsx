import Link from "next/link";
import { StoryRow } from "@/components/admin/StoryRow";
import { say } from "@/lib/admin-lang";
import { countStories, findStories, VIEWS, type View } from "@/lib/admin-stories";
import { adminLang } from "@/lib/admin-text";
import { canPublish, requireStaff } from "@/lib/auth";
import { rowOf } from "@/lib/story-row";

export default async function StoriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const staff = await requireStaff(), lang = await adminLang(), x = say(lang), p = await searchParams;
  const view = VIEWS.find((v) => v === p.show) ?? "all", q = typeof p.q === "string" ? p.q.trim().slice(0, 80) : "", page = Math.min(400, Math.max(1, Math.floor(Number(p.page)) || 1));
  const names: Record<View, string> = { all: x("सभी", "All"), review: x("जांच बाकी", "To review"), scheduled: x("समय तय", "Scheduled"), live: x("वेबसाइट पर", "Live"), draft: x("ड्राफ्ट", "Drafts"), english: x("अंग्रेजी बाकी", "English pending") };
  const [{ items, more }, ...counts] = await Promise.all([findStories(view, q, page), ...VIEWS.map(countStories)]);
  const link = (o: { show?: View; page?: number }) => `/admin/stories?${new URLSearchParams({ show: o.show ?? view, ...(q ? { q } : {}), ...(o.page && o.page > 1 ? { page: String(o.page) } : {}) })}`;
  return (
    <div className="stack">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", justifyContent: "space-between" }}><h1>{x("खबरें", "Stories")}</h1><Link className="bt p" href="/admin/stories/new">{x("+ नई खबर", "+ New story")}</Link></div>
      <nav className="tabs" aria-label={x("खबरों की सूची", "Story lists")}>{VIEWS.map((v, i) => <Link key={v} href={link({ show: v })} aria-current={v === view ? "page" : undefined}>{names[v]} <span>{counts[i]}</span></Link>)}</nav>
      <section className="card">
        <form style={{ display: "flex", gap: 10, marginBottom: 16 }} role="search"><input type="hidden" name="show" value={view} /><input className="fi" type="search" name="q" key={q} defaultValue={q} maxLength={80} placeholder={x("खबर खोजें", "Find a story")} aria-label={x("खबर खोजें", "Find a story")} /><button className="bt">{x("खोजें", "Search")}</button></form>
        {items.map((s) => <StoryRow key={s.id} {...rowOf(lang, s, canPublish(staff))} />)}
        {!items.length && <p>{x("यहां कोई खबर नहीं है।", "There are no stories here.")}</p>}
        {(page > 1 || more) && <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 18 }}>{page > 1 && <Link className="bt" href={link({ page: page - 1 })}>{x("नई खबरें", "Newer")}</Link>}{more && <Link className="bt" href={link({ page: page + 1 })}>{x("पुरानी खबरें", "Older")}</Link>}</div>}
      </section>
    </div>
  );
}
