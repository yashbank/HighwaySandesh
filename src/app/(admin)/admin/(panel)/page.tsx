import Link from "next/link";
import { AlertForm } from "@/components/admin/AlertForm";
import { StoryRow } from "@/components/admin/StoryRow";
import { Icon } from "@/components/site/Icon";
import { fileSize, say, when } from "@/lib/admin-lang";
import { countStories, findStories } from "@/lib/admin-stories";
import { adminLang } from "@/lib/admin-text";
import { canPublish, requireStaff } from "@/lib/auth";
import { indiaDay } from "@/lib/india-time";
import { rowOf } from "@/lib/story-row";
import { asUser } from "@/lib/supabase/server";

type Read = { views: number; day: string; stories: { id: number; title_hi: string; title_en: string; places: { name_hi: string; name_en: string } | null } };

export default async function AdminHome() {
  const staff = await requireStaff(), lang = await adminLang(), x = say(lang), db = await asUser(), editor = canPublish(staff);
  const n = lang === "hi" ? "name_hi" : "name_en", today = indiaDay();
  const [next, review, waiting, english, reads, storage, front, log, posted, videos] = await Promise.all([
    findStories("scheduled", "", 1, 5), findStories("review", "", 1, 5), countStories("review"), countStories("english"),
    db.from("story_views").select("views, day, stories!inner(id, title_hi, title_en, places(name_hi, name_en))").gte("day", indiaDay(6)).order("views", { ascending: false }).limit(1000),
    db.rpc("storage_use"), editor ? db.from("front_settings").select("alert_hi, alert_en").maybeSingle() : null,
    editor ? db.from("activity").select("id, action, detail, created_at").order("id", { ascending: false }).limit(6) : null,
    db.from("stories").select("id", { count: "exact", head: true }).eq("status", "published").gte("publish_at", `${today}T00:00:00+05:30`).lte("publish_at", new Date().toISOString()),
    db.from("stories").select("id", { count: "exact", head: true }).eq("kind", "video").eq("status", "published"),
  ]);
  const rows = (reads.data ?? []) as unknown as Read[], sum = (list: Read[]) => list.reduce((a, r) => a + r.views, 0);
  const group = (key: (r: Read) => string | undefined) => { const m = new Map<string, number>(); rows.forEach((r) => { const k = key(r); if (k) m.set(k, (m.get(k) ?? 0) + r.views); }); return [...m].sort((a, b) => b[1] - a[1]).slice(0, 5); };
  const top = group((r) => (lang === "en" && r.stories.title_en) || r.stories.title_hi), cities = group((r) => r.stories.places?.[n]), most = cities[0]?.[1] ?? 1;
  const bytes = ((storage.data ?? []) as { bytes: number }[]).reduce((a, r) => a + Number(r.bytes), 0), format = (v: number) => v.toLocaleString("en-IN");
  const label: Record<string, string> = { "theme.published": x("वेबसाइट का नया रूप प्रकाशित हुआ", "A new website look was published"), "staff.changed": x("टीम में बदलाव हुआ", "The team was changed"), "story.published": x("खबर छपी", "Story published"), "story.sent": x("खबर जांच के लिए आई", "Story sent for review"), "issue.published": x("ई-पेपर छपा", "E-paper published"), "issue.deleted": x("ई-पेपर हटाया गया", "E-paper deleted"), "story.deleted": x("खबर हटाई गई", "Story deleted") };
  const tiles = [["/admin/stories/new", "plus", x("नई खबर", "New story"), x("लिखें, फोटो लगाएं, छापें", "Write, add photos, publish"), "r"], ["/admin/stories/new?kind=video", "video", x("नया वीडियो", "New video"), x("YouTube लिंक से", "From a YouTube link"), ""], ...(editor ? [["/admin/epaper", "paper", x("ई-पेपर", "E-paper"), x("PDF डालें, खबरें बनाएं", "Add the PDF, make stories"), ""], ["/admin/front", "front", x("पहला पेज", "Front page"), x("क्या दिखे, किस क्रम में", "What shows, in which order"), "y"]] : []), ["/admin/stories?show=scheduled", "news", x("समय तय खबरें", "Scheduled"), x("आगे क्या छपेगा", "What comes next"), "w"]] as [string, "plus" | "video" | "front" | "news" | "paper", string, string, string][];
  return (
    <div className="stack">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "end" }}><h1>{x("नमस्ते", "Hello")}{staff.name && `, ${staff.name}`}</h1><div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}><a className="bt" href="/" target="_blank" rel="noreferrer">{x("वेबसाइट देखें", "View the website")}</a><Link className="bt" href="/admin/password">{x("पासवर्ड बदलें", "Change password")}</Link></div></div>
      <div className="tiles">{tiles.map(([href, icon, name, about, tone]) => <Link key={href} className={`tile ${tone}`} href={href}><Icon name={icon} size={36} /><span><strong>{name}</strong>{about}</span></Link>)}</div>
      <section className="card tiles" aria-label={x("आज", "Today")}>
        {([[format(posted.count ?? 0), x("खबरें आज छपीं", "stories published today")], [format(sum(rows.filter((r) => r.day === today))), x("बार आज पढ़ी गईं", "reads today")], [format(sum(rows)), x("बार 7 दिन में पढ़ी गईं", "reads in 7 days")], [fileSize(bytes), x("जगह इस्तेमाल हुई", "of storage used")]] as const).map(([v, name]) => <div key={name}><strong className="num">{v}</strong>{name}</div>)}
      </section>
      {editor && videos.count === 0 && <section className="card" style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", justifyContent: "space-between" }}><p style={{ flex: "1 1 300px" }}><strong>{x("अभी कोई वीडियो नहीं है।", "There are no videos yet.")}</strong> {x("अपना पहला YouTube वीडियो जोड़ें। छपते ही वीडियो वाला हिस्सा वेबसाइट पर अपने आप दिखने लगेगा।", "Add your first YouTube video. The video section appears on the website by itself once it is published.")}</p><Link className="bt p" href="/admin/stories/new?kind=video">{x("पहला वीडियो जोड़ें", "Add the first video")}</Link></section>}
      {review.items.length > 0 && <section className="card"><h2 style={{ marginBottom: 10 }}>{x("जांच के लिए आई खबरें", "Waiting for review")} ({waiting})</h2>{review.items.map((s) => <StoryRow key={s.id} {...rowOf(lang, s, editor)} />)}</section>}
      <section className="card"><h2 style={{ marginBottom: 10 }}>{x("आगे क्या छपेगा", "Coming up")}</h2>{next.items.map((s) => <StoryRow key={s.id} {...rowOf(lang, s, editor)} />)}{!next.items.length && <p>{x("अभी किसी खबर का समय तय नहीं है।", "Nothing is scheduled.")}</p>}</section>
      {editor && front?.data && <AlertForm lang={lang} hi={front.data.alert_hi} en={front.data.alert_en} />}
      {editor && english > 0 && <section className="card" style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", justifyContent: "space-between" }}><p>{x(`${english} छपी खबरों की अंग्रेजी जांचनी बाकी है।`, `${english} published stories still need their English checked.`)}</p><Link className="bt" href="/admin/stories?show=english">{x("देखें", "See them")}</Link></section>}
      <div className="pair">
        <section className="card"><h2 style={{ marginBottom: 10 }}>{x("सबसे ज्यादा पढ़ी गईं (7 दिन)", "Most read (7 days)")}</h2>{top.map(([name, v]) => <div className="row" key={name} style={{ flexWrap: "nowrap" }}><span style={{ flex: 1 }}>{name}</span><strong>{format(v)}</strong></div>)}{!top.length && <p>{x("अभी गिनती शुरू नहीं हुई है।", "No reads counted yet.")}</p>}</section>
        <section className="card"><h2 style={{ marginBottom: 10 }}>{x("शहर के हिसाब से", "By city")}</h2>{cities.map(([name, v]) => <div className="row" key={name} style={{ flexWrap: "nowrap" }}><span style={{ width: 90, flex: "none" }}>{name}</span><span aria-hidden="true" style={{ flex: 1, height: 14, borderRadius: 7, background: "#e6e1d6", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${(v / most) * 100}%`, background: "var(--red)" }} /></span><strong>{format(v)}</strong></div>)}{!cities.length && <p>{x("अभी गिनती शुरू नहीं हुई है।", "No reads counted yet.")}</p>}</section>
      </div>
      {editor && <section className="card"><h2 style={{ marginBottom: 10 }}>{x("हाल के बदलाव", "Recent changes")}</h2>
        {log?.data?.length ? log.data.map((a) => <div className="row" key={a.id}><span style={{ flex: "1 1 220px" }}>{label[a.action] ?? a.action}{(a.detail as { title?: string } | null)?.title && <span className="mut">: {(a.detail as { title: string }).title}</span>}</span><span className="mut">{when(lang, a.created_at)}</span></div>) : <p>{x("अभी कोई बदलाव नहीं हुआ है।", "No changes yet.")}</p>}
      </section>}
    </div>
  );
}
