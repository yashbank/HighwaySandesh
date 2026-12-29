import { ClearButton } from "@/components/admin/ClearButton";
import { fileSize, say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { requireStaff } from "@/lib/auth";
import { PLANNED_BYTES } from "@/lib/storage";
import { asUser } from "@/lib/supabase/server";

export default async function StoragePage() {
  await requireStaff({ editor: true });
  const lang = await adminLang(), x = say(lang), db = await asUser(), [use, spare] = await Promise.all([db.rpc("storage_use"), db.rpc("unused_photos")]);
  if (use.error || spare.error) throw new Error("Could not read storage");
  const rows = use.data as { kind: string; files: number; bytes: number }[], unused = spare.data as { id: string; url: string; bytes: number }[];
  const of = (...kinds: string[]) => rows.filter((r) => kinds.includes(r.kind)).reduce((a, r) => ({ files: a.files + Number(r.files), bytes: a.bytes + Number(r.bytes) }), { files: 0, bytes: 0 });
  const parts = [[x("फोटो", "Photos"), of("photo"), "#D50032"], [x("ई-पेपर", "E-paper"), of("epaper"), "#141414"], [x("विज्ञापन", "Ads"), of("ad"), "#8b867d"], [x("लोगो", "Logos"), of("logo", "icon"), "#F5B82E"]] as const;
  const total = parts.reduce((n, p) => n + p[1].bytes, 0), free = unused.reduce((n, p) => n + p.bytes, 0);
  return (
    <div className="stack">
      <h1>{x("स्टोरेज", "Storage")}</h1>
      <section className="card stack"><p style={{ fontSize: 20 }}><strong className="num">{fileSize(total)}</strong>{x("इस्तेमाल हुआ, 10 GB में से", "used of the planned 10 GB")}</p>
        <div className="meter" aria-hidden="true">{parts.map(([name, p, color]) => <span key={name} style={{ width: `${Math.min(100, (p.bytes / PLANNED_BYTES) * 100)}%`, background: color }} />)}</div>
        {total > PLANNED_BYTES * 0.8 && <p className="err">{x("जगह भरने वाली है। नीचे से पुरानी फाइलें हटाएं।", "Space is running out. Remove old files below.")}</p>}
        {parts.map(([name, p, color]) => <div className="row" key={name}><i aria-hidden="true" style={{ width: 16, height: 16, borderRadius: 4, background: color }} /><span style={{ flex: 1 }}>{name} <span className="mut">({p.files})</span></span><strong>{fileSize(p.bytes)}</strong></div>)}
        <p className="mut">{x("वीडियो YouTube पर रहते हैं, इसलिए यहां जगह नहीं लेते।", "Videos stay on YouTube, so they take no space here.")}</p></section>
      <section className="card stack"><h2>{x("जगह खाली करें", "Free up space")}</h2>
        <p>{unused.length ? x(`${unused.length} फाइलें किसी खबर या अंक में नहीं लगी हैं। इन्हें हटाने से ${fileSize(free)} जगह खाली होगी।`, `${unused.length} files are not in any story or issue. Removing them frees ${fileSize(free)}.`) : x("सभी फाइलें इस्तेमाल में हैं। हटाने के लिए कुछ नहीं है।", "Every file is in use. There is nothing to remove.")}</p>
        {unused.length > 0 && <><div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{unused.slice(0, 12).map((p) => <img key={p.id} src={p.url} alt="" loading="lazy" style={{ width: 96, height: 70, objectFit: "cover", borderRadius: 8 }} />)}</div><ClearButton lang={lang} /></>}
      </section>
    </div>
  );
}
