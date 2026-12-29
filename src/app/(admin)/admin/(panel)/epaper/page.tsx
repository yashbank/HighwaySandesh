import Link from "next/link";
import { PaperUpload } from "@/components/admin/PaperUpload";
import { say, when } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { requireStaff } from "@/lib/auth";
import { issueSlug, type PaperPage } from "@/lib/issues";
import { asUser } from "@/lib/supabase/server";

type Row = { id: number; day: string; edition: number; volume: number | null; number: string; status: string; publish_at: string | null; pages: PaperPage[]; stories: { count: number }[] };
const SIZE = 30;

export default async function PapersAdmin({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireStaff({ editor: true });
  const lang = await adminLang(), x = say(lang), page = Math.min(400, Math.max(1, Math.floor(Number((await searchParams).page)) || 1));
  const { data, error } = await (await asUser()).from("issues").select("id, day, edition, volume, number, status, publish_at, pages, stories(count)").order("day", { ascending: false }).order("edition").range((page - 1) * SIZE, page * SIZE);
  if (error) throw new Error("Could not read issues: " + error.message);
  const rows = data as unknown as Row[], date = (d: string) => new Intl.DateTimeFormat(lang === "hi" ? "hi-IN-u-nu-latn" : "en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  return (
    <div className="stack">
      <h1>{x("ई-पेपर", "E-paper")}</h1>
      <PaperUpload lang={lang} />
      <section className="card"><h2 style={{ marginBottom: 10 }}>{x("सभी अंक", "All issues")}</h2>
        {rows.slice(0, SIZE).map((i) => {
          const live = i.status === "published" && new Date(i.publish_at!) <= new Date(), later = i.status === "published" && !live, made = i.stories[0]?.count ?? 0;
          return (
            <div className="item" key={i.id}>
              <img src={i.pages[0].small} alt="" loading="lazy" style={{ objectPosition: "top" }} />
              <div style={{ minWidth: 0 }}><Link className="t" href={`/admin/epaper/${i.id}`}>{date(i.day)}</Link><div style={{ display: "flex", flexWrap: "wrap", gap: "6px 10px", alignItems: "center", marginTop: 6 }}><span className={`chip ${live ? "go" : later ? "wait" : ""}`}>{live ? x("वेबसाइट पर", "Live") : later ? x("समय तय", "Scheduled") : x("ड्राफ्ट", "Draft")}</span><span className="mut">{[i.number && x(`अंक ${i.number}`, `Issue ${i.number}`), x(`${i.pages.length} पन्ने`, `${i.pages.length} pages`), made > 0 && x(`${made} खबरें बनीं`, `${made} stories made`), later && when(lang, i.publish_at!)].filter(Boolean).join(" · ")}</span></div></div>
              <div className="acts"><Link className="bt sm" href={`/admin/epaper/${i.id}/stories`}>{x("खबरें बनाएं", "Make stories")}</Link>{live && <a className="bt sm" href={`${lang === "en" ? "/en" : ""}/epaper/${issueSlug(i)}`} target="_blank" rel="noreferrer">{x("देखें", "View")}</a>}</div>
            </div>
          );
        })}
        {!rows.length && <p>{x("अभी कोई अंक नहीं है। ऊपर अखबार की PDF डालें।", "There are no issues yet. Add the newspaper PDF above.")}</p>}
        {(page > 1 || rows.length > SIZE) && <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 18 }}>{page > 1 && <Link className="bt" href={`/admin/epaper?page=${page - 1}`}>{x("नए अंक", "Newer")}</Link>}{rows.length > SIZE && <Link className="bt" href={`/admin/epaper?page=${page + 1}`}>{x("पुराने अंक", "Older")}</Link>}</div>}
      </section>
    </div>
  );
}
