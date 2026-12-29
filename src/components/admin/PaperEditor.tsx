"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { changePage, removeIssue, saveIssue, type IssueInput } from "@/app/(admin)/admin/(panel)/epaper/actions";
import { say, when as moment, type AdminLang } from "@/lib/admin-lang";
import type { PaperPage } from "@/lib/issues";
import { cover, pageCanvas, pictures } from "@/lib/pdf/open-paper";
import type { Box } from "@/lib/pdf/page-text";
import { PageSheet, place } from "./PageSheet";
import { sendPage } from "./PaperUpload";

export function PaperEditor({ lang, initial, pages, slug, state }: { lang: AdminLang; initial: IssueInput; pages: PaperPage[]; slug: string; state: { status: string; at: string | null } }) {
  const uid = useId(), x = say(lang), router = useRouter(), [f, setForm] = useState(initial), [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null), [busy, begin] = useTransition(), [sure, setSure] = useState(false);
  const [open, setOpen] = useState<number | null>(null), [areas, setAreas] = useState<Box[]>([]), [opened] = useState(() => Date.now());
  const set = (part: Partial<IssueInput>) => { setNote(null); setForm((v) => ({ ...v, ...part })); };
  const live = state.status === "published", later = live && new Date(state.at!).getTime() > opened, page = open === null ? null : pages[open], ratio = page ? page.w / page.h : 1;
  const status = later ? x(`समय तय है: ${moment(lang, state.at!)}`, `Scheduled: ${moment(lang, state.at!)}`) : live ? x("वेबसाइट पर है", "On the website") : x("ड्राफ्ट", "Draft");

  const send = (to: IssueInput["status"]) => begin(async () => {
    const r = await saveIssue({ ...f, status: to });
    if (!r.ok) return setNote({ text: r.error, bad: true });
    setNote({ text: r.status === "draft" ? x("सेव हो गया।", "Saved.") : new Date(r.at!) > new Date() ? x(`समय तय हो गया: ${moment(lang, r.at!)}`, `Scheduled: ${moment(lang, r.at!)}`) : x("ई-पेपर वेबसाइट पर आ गया है।", "The e-paper is on the website.") });
    router.refresh();
  });
  const hide = () => begin(async () => {
    try {
      const c = await pageCanvas(page!.src);
      cover(c, areas);
      const sent = await sendPage(await pictures(c));
      if (typeof sent === "string") return setNote({ text: sent, bad: true });
      const r = await changePage(initial.id, open! + 1, sent, areas);
      if (!r.ok) return setNote({ text: r.error, bad: true });
      setAreas([]); setNote({ text: x("चुना हुआ हिस्सा छिपा दिया गया।", "The marked area is hidden.") });
      router.refresh();
    } catch (e) { console.error(e); setNote({ text: x("पन्ना नहीं खुला। फिर कोशिश करें।", "The page did not open. Please try again."), bad: true }); }
  });

  return (
    <>
      <div className="two">
        <section className="card stack"><h2>{x("पन्ने", "Pages")}</h2>
          <div className="sheets">{pages.map((p, i) => <button key={p.src} type="button" aria-pressed={open === i} aria-label={x(`पन्ना ${i + 1} खोलें`, `Open page ${i + 1}`)} onClick={() => { setAreas([]); setOpen(open === i ? null : i); }}><img src={p.small} alt="" loading="lazy" style={{ aspectRatio: p.w / p.h }} /><span>{x(`पन्ना ${i + 1}`, `Page ${i + 1}`)}</span></button>)}</div>
          {page ? <>
            <p>{x("जो हिस्सा वेबसाइट पर नहीं दिखाना है, उस पर उंगली या माउस खींचें।", "Drag over any part that should not be on the website.")}</p>
            <PageSheet key={page.src} src={page.src} alt={x(`पन्ना ${open! + 1}`, `Page ${open! + 1}`)} ratio={ratio} onDraw={busy ? undefined : (b) => setAreas((a) => [...a, b])}>{areas.map((b, i) => <button key={i} type="button" className="area on" style={place(b, ratio)} aria-label={x("यह निशान हटाएं", "Remove this mark")} onPointerDown={(e) => e.stopPropagation()} onClick={() => setAreas((a) => a.filter((_, k) => k !== i))}>×</button>)}</PageSheet>
            {areas.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}><button type="button" className="bt p" disabled={busy} onClick={hide}>{x("चुना हुआ हिस्सा छिपाएं", "Hide the marked area")}</button><button type="button" className="bt" disabled={busy} onClick={() => setAreas([])}>{x("निशान हटाएं", "Clear marks")}</button></div>}
          </> : <p className="mut">{x("पन्ना जांचने या कुछ छिपाने के लिए उसे खोलें।", "Open a page to check it or to hide a part.")}</p>}
        </section>

        <div className="stack">
          <section className="card stack">
            <div><label className="lb" htmlFor={`${uid}day`}>{x("अखबार की तारीख", "Date of the paper")}</label><input className="fi" id={`${uid}day`} type="date" value={f.day} onChange={(e) => set({ day: e.target.value })} /></div>
            <div className="pair" style={{ gridTemplateColumns: "1fr 1fr" }}><div><label className="lb" htmlFor={`${uid}vol`}>{x("वर्ष", "Year no.")}</label><input className="fi" id={`${uid}vol`} inputMode="numeric" value={f.volume ?? ""} onChange={(e) => set({ volume: Number(e.target.value.replace(/\D/g, "").slice(0, 3)) || null })} /></div><div><label className="lb" htmlFor={`${uid}no`}>{x("अंक", "Issue no.")}</label><input className="fi" id={`${uid}no`} maxLength={24} value={f.number} onChange={(e) => set({ number: e.target.value })} /></div></div>
          </section>
          <section className="card stack"><h2>{x("कब छपे", "When to publish")}</h2>
            <div className="seg" role="radiogroup" aria-label={x("कब छपे", "When to publish")} style={{ justifySelf: "start" }}><label><input type="radio" name={`${uid}when`} checked={f.when === "now"} onChange={() => set({ when: "now" })} />{live && !later ? x("वही समय रखें", "Keep its time") : x("अभी", "Now")}</label><label><input type="radio" name={`${uid}when`} checked={f.when === "later"} onChange={() => set({ when: "later" })} />{x("समय चुनें", "Choose a time")}</label></div>
            {f.when === "later" && <div><label className="lb" htmlFor={`${uid}at`}>{x("तारीख और समय (भारत)", "Date and time (India)")}</label><input className="fi" id={`${uid}at`} type="datetime-local" value={f.at} onChange={(e) => set({ at: e.target.value })} /></div>}
          </section>
          <section className="card stack"><p><strong>{x("स्थिति:", "Status:")}</strong> {status}</p>
            <Link className="bt p" href={`/admin/epaper/${initial.id}/stories`}>{x("इस अंक से खबरें बनाएं", "Make stories from this issue")}</Link>
            {live && !later && <a className="bt" href={`${lang === "en" ? "/en" : ""}/epaper/${slug}`} target="_blank" rel="noreferrer">{x("वेबसाइट पर देखें", "View on the website")}</a>}
            {sure ? <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}><button type="button" className="bt p" disabled={busy} onClick={() => begin(async () => { const r = await removeIssue(initial.id); if (!r.ok) return setNote({ text: r.error, bad: true }); router.replace("/admin/epaper"); })}>{x("हां, हमेशा के लिए हटाएं", "Yes, delete for good")}</button><button type="button" className="bt" onClick={() => setSure(false)}>{x("रहने दें", "Keep it")}</button></div> : <button type="button" className="bt" onClick={() => setSure(true)}>{x("अंक हटाएं", "Delete issue")}</button>}
            <Link className="bt" href="/admin/epaper">{x("सभी अंक", "All issues")}</Link>
          </section>
        </div>
      </div>
      <div className="bar">
        <span role="status" style={{ flex: "1 1 200px", color: note?.bad ? "#FFB3C1" : "#fff", fontWeight: 600 }}>{busy ? x("हो रहा है…", "Working…") : note?.text ?? status}</span>
        <button type="button" className="bt" disabled={busy} onClick={() => send("draft")}>{live ? x("वेबसाइट से हटाएं", "Take down") : x("ड्राफ्ट सेव करें", "Save draft")}</button>
        <button type="button" className="bt p" disabled={busy} onClick={() => send("published")}>{f.when === "later" ? x("समय तय करें", "Schedule") : live && !later ? x("बदलाव छापें", "Publish changes") : x("अभी छापें", "Publish now")}</button>
      </div>
    </>
  );
}
