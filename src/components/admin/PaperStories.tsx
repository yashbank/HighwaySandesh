"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState, useSyncExternalStore } from "react";
import { saveStory, uploadPhoto, type StoryInput } from "@/app/(admin)/admin/(panel)/stories/actions";
import { say, type AdminLang } from "@/lib/admin-lang";
import type { PaperPage } from "@/lib/issues";
import { findStories, storyIn, type Found } from "@/lib/pdf/find-stories";
import { cut, pageCanvas } from "@/lib/pdf/open-paper";
import type { Box, Line } from "@/lib/pdf/page-text";
import { canTranslate, translator } from "@/lib/translate";
import { PageSheet, place } from "./PageSheet";

type Option = { id: string; name: string };
type Card = Found & { key: number; page: number; on: boolean; place: string; made?: number };
type Props = { lang: AdminLang; id: number; day: string; pages: PaperPage[]; texts: { page: number; lines: Line[]; photos: Box[] }[]; made: { id: number; title_hi: string; status: string; issue_page: number | null }[]; names: { id: string; name_hi: string }[]; sections: Option[]; places: Option[]; editor: boolean };

const noChange = () => () => {};
const squeeze = (s: string) => s.replace(/[\s:,।.'‘’"-]/g, "");

export function PaperStories({ lang, id, day, pages, texts, made, names, sections, places, editor }: Props) {
  const uid = useId(), x = say(lang), router = useRouter(), [page, setPage] = useState(1), [picked, setPicked] = useState<number | null>(null), [mode, setMode] = useState<"" | "story" | "photo">("");
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null), [busy, setBusy] = useState(false), [english, setEnglish] = useState(true);
  const chrome = useSyncExternalStore(noChange, canTranslate, () => false);
  const placeOf = useMemo(() => (body: string) => { const start = body.replace(/^## .*\n+/, "").slice(0, 60).split("।")[0]; return names.find((n) => start.includes(n.name_hi))?.id ?? ""; }, [names]);
  const [cards, setCards] = useState<Card[]>(() => {
    let key = 0;
    return texts.flatMap((t) => { const p = pages[t.page - 1]; return p ? findStories(t.lines, t.photos, (1000 * p.h) / p.w).map((f) => ({ ...f, key: ++key, page: t.page, on: false, place: "", made: made.find((m) => m.issue_page === t.page && squeeze(m.title_hi) === squeeze(f.title))?.id })) : []; }).map((c) => ({ ...c, place: placeOf(c.body) }));
  });
  useEffect(() => {
    if (!busy) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", stop);
    return () => removeEventListener("beforeunload", stop);
  }, [busy]);
  const text = texts.find((t) => t.page === page), sheet = pages[page - 1], ratio = sheet.w / sheet.h, here = cards.filter((c) => c.page === page), chosen = cards.filter((c) => c.on && !c.made);
  const set = (key: number, part: Partial<Card>) => { setNote(null); setCards((all) => all.map((c) => (c.key === key ? { ...c, ...part } : c))); };
  const pick = (key: number, scroll = false) => { setPicked(key); if (scroll) document.getElementById(`${uid}card${key}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }); };

  const draw = (b: Box) => {
    if (mode === "photo" && picked !== null) { set(picked, { photo: b }); setMode(""); return; }
    const f = text && storyIn(text.lines, text.photos, b);
    setMode("");
    if (!f) return setNote({ text: x("इस हिस्से में लिखाई नहीं मिली।", "No text was found in this area."), bad: true });
    const key = Math.max(0, ...cards.map((c) => c.key)) + 1;
    setCards((all) => [...all, { ...f, key, page, on: true, place: placeOf(f.body) }]); setPicked(key);
  };

  const save = async () => {
    if (!chosen.length) return;
    setBusy(true); setNote(null);
    const sheets = new Map<number, HTMLCanvasElement>(), engines = new Map<string, Awaited<ReturnType<typeof translator>>>();
    let done = 0, wrong = "", untranslated = 0;
    const turn = async (from: "hi" | "en", to: "hi" | "en") => {
      if (!chrome || !english) return null;
      if (!engines.has(from)) engines.set(from, await translator(from, to, (p) => setNote({ text: x(`अनुवाद की फाइल पहली बार आ रही है: ${Math.round(p * 100)}%`, `Getting the translation file, first time only: ${Math.round(p * 100)}%`) })).catch(() => null));
      return engines.get(from) ?? null;
    };
    // Ask for the translators first, while the click still counts.
    if (chosen.some((c) => !c.english)) await turn("hi", "en");
    if (chosen.some((c) => c.english)) await turn("en", "hi");
    for (const c of chosen) {
      setNote({ text: x(`खबर ${done + 1} / ${chosen.length} बन रही है…`, `Making story ${done + 1} of ${chosen.length}…`) });
      try {
        let cover: string | null = null;
        if (c.photo) {
          if (!sheets.has(c.page)) sheets.set(c.page, await pageCanvas(pages[c.page - 1].src));
          const { blob, width, height } = await cut(sheets.get(c.page)!, c.photo), form = new FormData();
          form.set("file", new File([blob], "photo", { type: blob.type })); form.set("width", String(width)); form.set("height", String(height));
          const r = await uploadPhoto(form);
          if (r.ok) cover = r.url; else { wrong = r.error; break; }
        }
        const t = await turn(c.english ? "en" : "hi", c.english ? "hi" : "en"), own = { title: c.title.trim(), summary: c.summary.trim(), body: c.body.trim() };
        let other = c.english ? own : { title: "", summary: "", body: "" };
        if (t) try { other = { title: (await t.text(own.title)).replace(/\s+/g, " ").slice(0, 300), summary: (await t.text(own.summary)).slice(0, 600), body: await t.text(own.body) }; } catch (e) { console.error(e); untranslated++; }
        else untranslated++;
        const hi = c.english ? other : own, en = c.english ? own : other;
        const story: StoryInput = {
          id: null, seen: null, kind: "story", section_id: c.section, place_id: c.place || null, status: "draft", when: "later", at: `${day}T06:00`, breaking: false, english_checked: false,
          title_hi: hi.title || own.title, summary_hi: hi.summary, body_hi: hi.body, title_en: en.title, summary_en: en.summary, body_en: en.body, cover_url: cover, cover_pos: "50% 40%", cover_alt_hi: "", cover_alt_en: "", gallery: [],
          figure_hi: "", figure_en: "", figure_note_hi: "", figure_note_en: "", youtube: "", issue_id: id, issue_page: c.page,
        };
        const r = await saveStory(story);
        if (!r.ok) { wrong = r.error; break; }
        done++; set(c.key, { made: r.id, on: false });
      } catch (e) { console.error(e); wrong = x("कुछ गड़बड़ हुई। बची हुई खबरें फिर से सेव करें।", "Something went wrong. Save the remaining stories again."); break; }
    }
    engines.forEach((e) => e?.close());
    setBusy(false);
    setNote({ bad: !!wrong, text: [done > 0 && x(`${done} खबरें ड्राफ्ट में सेव हुईं।`, `${done} stories saved as drafts.`), done > 0 && untranslated > 0 && x("अनुवाद नहीं हुआ, बाद में खबर खोलकर कर सकते हैं।", "They are not translated; you can do that later inside each story."), wrong].filter(Boolean).join(" ") });
    router.refresh();
  };

  return (
    <>
      <nav className="tabs" aria-label={x("पन्ने", "Pages")} style={{ marginTop: 14 }}>{pages.map((p, i) => <button key={p.src} type="button" className="bt sm" aria-pressed={page === i + 1} onClick={() => { setPage(i + 1); setMode(""); setPicked(null); }}>{x(`पन्ना ${i + 1}`, `Page ${i + 1}`)} ({cards.filter((c) => c.page === i + 1).length})</button>)}</nav>
      <div className="cutter">
        <div className="stack" style={{ gap: 12 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
            <button type="button" className={`bt sm ${mode === "story" ? "p" : ""}`} disabled={busy || !text} onClick={() => setMode(mode === "story" ? "" : "story")}>{mode === "story" ? x("रद्द करें", "Cancel") : x("+ खुद खबर चुनें", "+ Mark a story yourself")}</button>
            <span className="mut" role="status">{mode === "story" ? x("पूरी खबर पर माउस खींचें।", "Drag over the whole story.") : mode === "photo" ? x("खबर की फोटो पर माउस खींचें।", "Drag over the photo for this story.") : x("खबर पर क्लिक करें।", "Click a story.")}</span>
          </div>
          <PageSheet key={page} src={sheet.src} alt={x(`पन्ना ${page}`, `Page ${page}`)} ratio={ratio} onDraw={mode ? draw : undefined}>
            {!mode && here.map((c) => <button key={c.key} type="button" className={`area pickable ${c.on ? "on" : ""} ${c.made ? "made" : ""} ${picked === c.key ? "now" : ""}`} style={place(c.box, ratio)} aria-pressed={c.on} aria-label={c.title} onClick={() => { if (!c.made && !busy) set(c.key, { on: picked === c.key ? !c.on : true }); pick(c.key, true); }} />)}
          </PageSheet>
        </div>

        <div className="stack">
          {!text?.lines.length && <p className="card">{x("इस पन्ने पर पढ़ी जा सकने वाली लिखाई नहीं है।", "This page has no text that can be read.")}</p>}
          {here.some((c) => !c.made) && <button type="button" className="bt sm" style={{ justifySelf: "start" }} disabled={busy} onClick={() => { const all = here.filter((c) => !c.made).every((c) => c.on); setCards((l) => l.map((c) => (c.page === page && !c.made ? { ...c, on: !all } : c))); }}>{here.filter((c) => !c.made).every((c) => c.on) ? x("सब हटाएं", "Clear all") : x("इस पन्ने की सभी खबरें चुनें", "Choose every story on this page")}</button>}
          {here.map((c) => (
            <article key={c.key} id={`${uid}card${c.key}`} className={`card stack found ${picked === c.key ? "now" : ""}`} onFocus={() => setPicked(c.key)}>
              {c.made ? <><h2>{c.title}</h2><p className="ok">{x("यह खबर बन चुकी है।", "This story is made.")} <Link href={`/admin/stories/${c.made}`}>{x("खोलें", "Open it")}</Link></p></> : <>
                <label className="tick"><input type="checkbox" checked={c.on} disabled={busy} onChange={(e) => set(c.key, { on: e.target.checked })} /><strong>{c.title || x("बिना हेडलाइन", "No headline")}</strong></label>
                {picked === c.key ? <>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>{c.photo && <Crop src={sheet.src} area={c.photo} ratio={ratio} alt={x("खबर की फोटो", "Photo for the story")} />}<button type="button" className="bt sm" disabled={busy} onClick={() => setMode("photo")}>{c.photo ? x("फोटो बदलें", "Change photo") : x("फोटो चुनें", "Choose a photo")}</button>{c.photo && <button type="button" className="bt sm" disabled={busy} onClick={() => set(c.key, { photo: null })}>{x("फोटो हटाएं", "Remove photo")}</button>}</div>
                  <div><label className="lb" htmlFor={`${uid}t${c.key}`}>{x("हेडलाइन", "Headline")}</label><textarea className="fi" id={`${uid}t${c.key}`} rows={2} maxLength={300} value={c.title} onChange={(e) => set(c.key, { title: e.target.value })} /></div>
                  <div><label className="lb" htmlFor={`${uid}s${c.key}`}>{x("छोटी जानकारी", "Short summary")}</label><textarea className="fi" id={`${uid}s${c.key}`} rows={3} maxLength={600} value={c.summary} onChange={(e) => set(c.key, { summary: e.target.value })} /></div>
                  <div><label className="lb" htmlFor={`${uid}b${c.key}`}>{x("पूरी खबर", "Full story")}</label><textarea className="fi" id={`${uid}b${c.key}`} rows={10} maxLength={60_000} value={c.body} onChange={(e) => set(c.key, { body: e.target.value })} /></div>
                  <div className="pair"><div><label className="lb" htmlFor={`${uid}c${c.key}`}>{x("विभाग", "Section")}</label><select className="fi" id={`${uid}c${c.key}`} value={c.section} onChange={(e) => set(c.key, { section: e.target.value as Card["section"] })}>{sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div><div><label className="lb" htmlFor={`${uid}p${c.key}`}>{x("शहर", "City")}</label><select className="fi" id={`${uid}p${c.key}`} value={c.place} onChange={(e) => set(c.key, { place: e.target.value })}><option value="">{x("कोई नहीं", "None")}</option>{places.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div></div>
                </> : <button type="button" className="bt sm" style={{ justifySelf: "start" }} onClick={() => pick(c.key)}>{x("देखें और बदलें", "View and edit")}</button>}
              </>}
            </article>
          ))}
        </div>
      </div>
      <div className="bar">
        <span role="status" style={{ flex: "1 1 200px", color: note?.bad ? "#FFB3C1" : "#fff", fontWeight: 600 }}>{note?.text ?? x(`${chosen.length} खबरें चुनी गईं`, `${chosen.length} stories chosen`)}</span>
        {chrome ? <label className="tick" style={{ color: "#fff" }}><input type="checkbox" checked={english} disabled={busy} onChange={(e) => setEnglish(e.target.checked)} />{x("अनुवाद भी करें", "Translate too")}</label> : <span style={{ color: "#c9c5bd" }}>{x("अनुवाद के लिए कंप्यूटर पर Chrome खोलें।", "To translate, use Chrome on a computer.")}</span>}
        <button type="button" className="bt p" disabled={busy || !chosen.length} onClick={() => void save()}>{editor ? x("ड्राफ्ट में सेव करें", "Save as drafts") : x("ड्राफ्ट में सेव करें", "Save as drafts")}</button>
      </div>
    </>
  );
}

/** Shows one area of the page picture without cutting a file. */
function Crop({ src, area, ratio, alt }: { src: string; area: Box; ratio: number; alt: string }) {
  const high = 1000 / ratio;
  return <span role="img" aria-label={alt} style={{ display: "block", width: 200, aspectRatio: area.w / area.h, borderRadius: 8, backgroundImage: `url("${src}")`, backgroundSize: `${(1000 / area.w) * 100}% ${(high / area.h) * 100}%`, backgroundPosition: `${(area.x / Math.max(1, 1000 - area.w)) * 100}% ${(area.y / Math.max(1, high - area.h)) * 100}%` }} />;
}
