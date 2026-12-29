"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { addIssue, isAdded, uploadPage } from "@/app/(admin)/admin/(panel)/epaper/actions";
import { say, type AdminLang } from "@/lib/admin-lang";
import { indiaDay } from "@/lib/india-time";
import type { PaperPage } from "@/lib/issues";
import { NotAPaper, openPaper, type PageText, type Picture } from "@/lib/pdf/open-paper";

type Job = { name: string; text: string; state: "wait" | "work" | "done" | "bad"; id?: number };

/** Sends both sizes of a page picture. Returns null when that fails. */
export async function sendPage(p: Picture): Promise<PaperPage | string> {
  const send = (blob: Blob, w: number, h: number) => { const f = new FormData(); f.set("file", new File([blob], "page", { type: blob.type })); f.set("width", String(w)); f.set("height", String(h)); return uploadPage(f); };
  const [big, small] = [await send(p.big, p.w, p.h), await send(p.small, 1000, Math.round((1000 * p.h) / p.w))];
  return !big.ok ? big.error : !small.ok ? small.error : { src: big.url, small: small.url, w: p.w, h: p.h };
}

export function PaperUpload({ lang }: { lang: AdminLang }) {
  const x = say(lang), router = useRouter(), [jobs, setJobs] = useState<Job[]>([]), busy = jobs.some((j) => j.state === "wait" || j.state === "work");
  useEffect(() => {
    if (!busy) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", stop);
    return () => removeEventListener("beforeunload", stop);
  }, [busy]);

  const add = async (files: File[]) => {
    if (!files.length || busy) return;
    setJobs(files.map((f) => ({ name: f.name, text: x("इंतज़ार में", "Waiting"), state: "wait" })));
    let last = 0;
    for (const [i, file] of files.entries()) {
      const tell = (text: string, state: Job["state"] = "work", id?: number) => setJobs((all) => all.map((j, k) => (k === i ? { ...j, text, state, id } : j)));
      try {
        tell(x("PDF पढ़ी जा रही है…", "Reading the PDF…"));
        const paper = await openPaper(file), { mast } = paper, day = mast.day ?? indiaDay();
        try {
          if (mast.day && mast.number && (await isAdded(day, mast.volume, mast.number))) { tell(x("यह अंक पहले से जुड़ा है।", "This issue is already added."), "bad"); continue; }
          const pages: PaperPage[] = [], texts: PageText[] = [];
          let wrong = "";
          for (let n = 1; n <= paper.count && !wrong; n++) {
            tell(x(`पन्ना ${n} / ${paper.count} तैयार हो रहा है…`, `Preparing page ${n} of ${paper.count}…`));
            const { picture, text } = await paper.page(n), sent = await sendPage(picture);
            if (typeof sent === "string") wrong = sent; else { pages.push(sent); texts.push(text); }
          }
          if (wrong) { tell(wrong, "bad"); continue; }
          const r = await addIssue({ day, volume: mast.volume, number: mast.number, pages, texts });
          if (!r.ok) { tell(r.error, "bad"); continue; }
          last = r.id;
          tell([mast.day ? x("ड्राफ्ट तैयार है।", "The draft is ready.") : x("ड्राफ्ट तैयार है। तारीख नहीं मिली, खुद चुनें।", "The draft is ready. No date was found, so choose it yourself."), paper.hidden ? x("बैंक की जानकारी अपने आप छिपा दी गई।", "Bank details were hidden automatically.") : ""].filter(Boolean).join(" "), "done", r.id);
        } finally { paper.close(); }
      } catch (e) {
        console.error(e);
        tell(e instanceof NotAPaper ? x("यह PDF नहीं खुली। दूसरी फाइल चुनें।", "This PDF did not open. Choose another file.") : x("कुछ गड़बड़ हुई। फिर कोशिश करें।", "Something went wrong. Please try again."), "bad");
      }
    }
    if (files.length === 1 && last) router.push(`/admin/epaper/${last}`); else router.refresh();
  };

  return (
    <section className="card stack">
      <label className="drop"><strong>{x("अखबार की PDF चुनें", "Choose the newspaper PDF")}</strong><span className="mut">{x("एक साथ कई अंक भी डाल सकते हैं। तारीख अपने आप पढ़ी जाती है।", "You can add many issues at once. Dates are read automatically.")}</span><input type="file" accept="application/pdf,.pdf" multiple disabled={busy} aria-label={x("अखबार की PDF चुनें", "Choose the newspaper PDF")} onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; void add(files); }} /></label>
      {jobs.length > 0 && <div role="status">{jobs.map((j, i) => <div className="row" key={i}><strong style={{ flex: "1 1 200px", overflowWrap: "anywhere" }}>{j.name}</strong><span className={j.state === "bad" ? "err" : j.state === "done" ? "ok" : "mut"}>{j.text}</span>{j.id && <Link className="bt sm" href={`/admin/epaper/${j.id}`}>{x("खोलें", "Open")}</Link>}</div>)}</div>}
      {busy && <p className="mut">{x("पूरा होने तक यह पेज खुला रखें।", "Keep this page open until it is done.")}</p>}
    </section>
  );
}
