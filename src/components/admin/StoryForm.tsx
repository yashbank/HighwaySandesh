"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { addPlace, removeStory, saveStory, uploadPhoto, type StoryInput } from "@/app/(admin)/admin/(panel)/stories/actions";
import { say, when as moment, type AdminLang } from "@/lib/admin-lang";
import { convertOldFont, isOldFont } from "@/lib/pdf/old-font";
import { shrink } from "@/lib/shrink";
import { canTranslate, translator } from "@/lib/translate";
import { youtubeId } from "@/lib/youtube";

type Option = { id: string; name: string };
export type StoryFormProps = { lang: AdminLang; initial: StoryInput; state: { status: string; at: string | null }; sections: Option[]; places: Option[]; editor: boolean; done?: boolean; paper?: { id: number; page: number | null } };

const MAX_UPLOAD = 1_700_000;
const noChange = () => () => {};

export function StoryForm({ lang, initial, state, sections, places, editor, done, paper }: StoryFormProps) {
  // Pages already left stay in the document, so names and ids must differ on each page.
  const uid = useId(), x = say(lang), router = useRouter(), [f, setForm] = useState(initial), [live, setLive] = useState(state), [cities, setCities] = useState(places);
  const told = (status: string, at: string | null) => (status === "published" && at && new Date(at) > new Date() ? x(`समय तय हो गया: ${moment(lang, at)}`, `Scheduled: ${moment(lang, at)}`) : status === "published" ? x("छप गई। वेबसाइट पर आ गई है।", "Published. It is on the website.") : status === "review" ? x("संपादक को भेज दी गई।", "Sent to the editor.") : x("ड्राफ्ट सेव हो गया।", "Draft saved."));
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(() => (done ? { text: told(state.status, state.at) } : null)), [busy, begin] = useTransition(), [uploading, setUploading] = useState(0), [sure, setSure] = useState(false), [city, setCity] = useState<{ hi: string; en: string } | null>(null);
  const [dirty, setDirty] = useState(false), body = useRef<HTMLTextAreaElement>(null), now = useRef(f);
  const set = (part: Partial<StoryInput>) => { setNote(null); setDirty(true); setForm((v) => ({ ...v, ...part })); };
  useEffect(() => { now.current = f; }, [f]);
  // A newer copy from the server replaces this one, unless something here is not saved yet.
  const [given, setGiven] = useState(initial.seen);
  if (initial.seen !== given) { setGiven(initial.seen); if (!dirty && !busy && initial.seen !== f.seen) { setForm(initial); setLive(state); } }
  // Warn before unsaved writing is lost.
  useEffect(() => {
    if (!dirty) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", stop);
    return () => removeEventListener("beforeunload", stop);
  }, [dirty]);

  const isLive = live.status === "published", [opened] = useState(() => Date.now()), later = isLive && live.at !== null && new Date(live.at).getTime() > opened;
  const video = f.kind === "video", videoId = video ? youtubeId(f.youtube) : null;

  const send = (status: StoryInput["status"]) => begin(async () => {
    const before = now.current, r = await saveStory({ ...before, status });
    if (!r.ok) return setNote({ text: r.error, bad: true });
    if (!before.id) { // Move to the story's own page, and leave an empty form behind.
      setForm(initial); setDirty(false);
      return router.replace(`/admin/stories/${r.id}?done=1`);
    }
    // Keep anything typed while saving.
    setForm((v) => ({ ...v, id: r.id, seen: r.seen, status })); setLive({ status: r.status, at: r.at }); if (now.current === before) setDirty(false);
    setNote({ text: told(r.status, r.at) });
  });

  const addFiles = async (files: FileList | null, place: "cover" | "gallery") => {
    const list = [...(files ?? [])].slice(0, place === "cover" ? 1 : 12 - f.gallery.length);
    if (!list.length) return;
    setNote(null); setUploading(list.length);
    for (const file of list) {
      try {
        const { blob, width, height } = await shrink(file, 1920, "photo", MAX_UPLOAD), form = new FormData();
        form.set("file", new File([blob], "photo", { type: blob.type })); form.set("width", String(width)); form.set("height", String(height));
        const r = await uploadPhoto(form);
        if (!r.ok) setNote({ text: r.error, bad: true });
        else { setDirty(true); setForm((v) => (place === "cover" ? { ...v, cover_url: r.url } : { ...v, gallery: [...v.gallery, r.url].slice(0, 12) })); }
      } catch { setNote({ text: x("यह फोटो नहीं खुली। PNG या JPG चुनें।", "This picture did not open. Choose a PNG or JPG."), bad: true }); }
      setUploading((n) => n - 1);
    }
  };
  const heading = () => {
    const box = body.current; if (!box) return;
    const at = box.selectionStart, before = f.body_hi.slice(0, at).trimEnd(), after = f.body_hi.slice(at).trimStart(), text = `${before}${before ? "\n\n" : ""}## `;
    set({ body_hi: `${text}${after ? `\n\n${after}` : ""}` });
    requestAnimationFrame(() => { box.focus(); box.setSelectionRange(text.length, text.length); });
  };

  // Text copied from the paper's design file is in an old font. It turns into real Hindi as it is pasted.
  const pasted = (key: "title_hi" | "summary_hi" | "body_hi" | "cover_alt_hi", max: number) => (e: React.ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const raw = e.clipboardData.getData("text/plain");
    if (raw.length < 4 || !isOldFont(raw)) return;
    e.preventDefault();
    const { selectionStart: a, selectionEnd: b } = e.currentTarget, text = convertOldFont(raw);
    set({ [key]: (f[key].slice(0, a ?? 0) + text + f[key].slice(b ?? 0)).slice(0, max) });
    setNote({ text: x("पुराने फॉन्ट की लिखाई हिंदी में बदल दी गई। एक बार पढ़ लें।", "The old-font text was turned into Hindi. Please read it once.") });
  };
  const chrome = useSyncExternalStore(noChange, canTranslate, () => false), [translating, setTranslating] = useState(false);
  const toEnglish = async () => {
    const from = now.current;
    setTranslating(true); setNote({ text: x("अनुवाद हो रहा है…", "Translating…") });
    try {
      const t = await translator("hi", "en", (p) => setNote({ text: x(`अनुवाद की फाइल पहली बार आ रही है: ${Math.round(p * 100)}%`, `Getting the translation file, first time only: ${Math.round(p * 100)}%`) }));
      if (!t) throw new Error("no translator");
      const one = async (s: string, max: number) => (s.trim() ? (await t.text(s)).slice(0, max) : "");
      const en = { title_en: (await one(from.title_hi, 300)).replace(/\s+/g, " "), summary_en: await one(from.summary_hi, 600), body_en: await one(from.body_hi, 60_000), cover_alt_en: await one(from.cover_alt_hi, 300), figure_note_en: await one(from.figure_note_hi, 200) };
      t.close();
      set({ ...en, english_checked: false });
      setNote({ text: x("अनुवाद तैयार है। पढ़कर “अंग्रेजी जांच ली है” चुनें।", "The translation is ready. Read it, then tick “The English is checked”.") });
    } catch (e) { console.error(e); setNote({ text: x("अनुवाद नहीं हुआ। कंप्यूटर पर नया Chrome इस्तेमाल करें।", "It was not translated. Use an up-to-date Chrome on a computer."), bad: true }); }
    setTranslating(false);
  };

  const field = (key: "title_hi" | "summary_hi" | "title_en" | "summary_en" | "cover_alt_hi" | "cover_alt_en" | "figure_hi" | "figure_en" | "figure_note_hi" | "figure_note_en" | "youtube", label: string, max: number, props: { rows?: number; hint?: string; lang?: string } = {}) => (
    <div><label className="lb" htmlFor={uid + key}>{label}</label>
      {props.rows ? <textarea className="fi" id={uid + key} rows={props.rows} maxLength={max} lang={props.lang} value={f[key]} onPaste={key === "title_hi" || key === "summary_hi" ? pasted(key, max) : undefined} onChange={(e) => set({ [key]: e.target.value })} /> : <input className="fi" id={uid + key} maxLength={max} lang={props.lang} value={f[key]} onChange={(e) => set({ [key]: e.target.value })} />}
      {props.hint && <p className="mut">{props.hint}</p>}</div>
  );
  const status = !f.id ? x("नई खबर", "New story") : later ? x(`समय तय है: ${moment(lang, live.at!)}`, `Scheduled: ${moment(lang, live.at!)}`) : isLive ? x("वेबसाइट पर है", "On the website") : live.status === "review" ? x("संपादक की जांच बाकी", "Waiting for the editor") : x("ड्राफ्ट", "Draft");

  return (
    <>
      <div className="two" inert={busy && !f.id}>
        <div className="stack">
          <section className="card stack">
            <div className="seg" role="radiogroup" aria-label={x("क्या डालना है", "What to add")} style={{ justifySelf: "start" }}>{(["story", "video"] as const).map((k) => <label key={k}><input type="radio" name={`${uid}kind`} checked={f.kind === k} onChange={() => set({ kind: k })} />{k === "story" ? x("खबर", "Story") : x("वीडियो", "Video")}</label>)}</div>
            {video && <>{field("youtube", x("YouTube लिंक", "YouTube link"), 300, { hint: videoId ? x("वीडियो मिल गया।", "Video found.") : x("वीडियो पहले YouTube पर डालें, फिर उसका लिंक यहां लगाएं।", "Put the video on YouTube first, then paste its link here.") })}
              {videoId && <img src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`} alt="" style={{ width: 240, borderRadius: 10 }} />}</>}
            {field("title_hi", x("हेडलाइन (हिंदी)", "Headline (Hindi)"), 300, { rows: 2, lang: "hi" })}
            {field("summary_hi", x("छोटी जानकारी", "Short summary"), 600, { rows: 2, lang: "hi" })}
            <div><div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 6 }}><label className="lb" htmlFor={`${uid}body_hi`} style={{ margin: 0 }}>{x("पूरी खबर", "Full story")}</label><button type="button" className="bt sm" onClick={heading}>{x("+ छोटी हेडिंग", "+ Small heading")}</button></div>
              <textarea className="fi" id={`${uid}body_hi`} ref={body} rows={14} lang="hi" maxLength={60_000} value={f.body_hi} onPaste={pasted("body_hi", 60_000)} onChange={(e) => set({ body_hi: e.target.value })} />
              <p className="mut">{x("नए पैराग्राफ के लिए एक लाइन खाली छोड़ें।", "Leave one empty line to start a new paragraph.")}</p></div>
          </section>

          <section className="card stack"><h2>{x("फोटो", "Photos")}</h2>
            {f.cover_url ? <div className="stack" style={{ gap: 12 }}>
              <img src={f.cover_url} alt={x("मुख्य फोटो", "Main photo")} style={{ width: "100%", maxWidth: 520, aspectRatio: "16 / 9", objectFit: "cover", objectPosition: f.cover_pos, borderRadius: 10 }} />
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}><div className="seg" role="radiogroup" aria-label={x("फोटो का कौन सा हिस्सा दिखे", "Part of the photo to show")}>{([["15", x("ऊपर", "Top")], ["40", x("बीच", "Middle")], ["80", x("नीचे", "Bottom")]] as const).map(([v, name]) => <label key={v}><input type="radio" name={`${uid}pos`} checked={f.cover_pos === `50% ${v}%`} onChange={() => set({ cover_pos: `50% ${v}%` })} />{name}</label>)}</div><button type="button" className="bt sm" onClick={() => set({ cover_url: null })}>{x("फोटो हटाएं", "Remove photo")}</button></div>
              {field("cover_alt_hi", x("फोटो में क्या है (फोटो के नीचे दिखेगा)", "What the photo shows (appears under it)"), 300, { lang: "hi" })}
            </div> : <label className="drop"><strong>{x("मुख्य फोटो चुनें", "Choose the main photo")}</strong><span className="mut">{x("फोटो अपने आप छोटी हो जाती है।", "Photos are made smaller by themselves.")}</span><input type="file" accept="image/*" disabled={uploading > 0} aria-label={x("मुख्य फोटो चुनें", "Choose the main photo")} onChange={(e) => { void addFiles(e.target.files, "cover"); e.target.value = ""; }} /></label>}
            {f.gallery.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>{f.gallery.map((g, i) => <span key={g} style={{ position: "relative" }}><img src={g} alt={x(`फोटो ${i + 1}`, `Photo ${i + 1}`)} style={{ width: 130, height: 96, objectFit: "cover", borderRadius: 8 }} /><button type="button" className="kill" aria-label={x(`फोटो ${i + 1} हटाएं`, `Remove photo ${i + 1}`)} onClick={() => set({ gallery: f.gallery.filter((u) => u !== g) })}>×</button></span>)}</div>}
            {f.gallery.length < 12 && <label className="bt" style={{ position: "relative", justifySelf: "start" }}>{x("+ और फोटो", "+ More photos")}<input type="file" accept="image/*" multiple disabled={uploading > 0} aria-label={x("और फोटो चुनें", "Choose more photos")} onChange={(e) => { void addFiles(e.target.files, "gallery"); e.target.value = ""; }} style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} /></label>}
            {uploading > 0 && <p role="status">{x("फोटो अपलोड हो रही है…", "Uploading photos…")}</p>}
          </section>

          <details className="card" open={!!f.title_en}><summary><h2 style={{ display: "inline" }}>English</h2></summary>
            <div className="stack" style={{ marginTop: 16 }}>
              {chrome ? <button type="button" className="bt" style={{ justifySelf: "start" }} disabled={translating || busy || !f.title_hi.trim()} onClick={() => void toEnglish()}>{x("हिंदी से अनुवाद करें", "Translate from Hindi")}</button> : <p className="mut">{x("मुफ्त अनुवाद के लिए यह पेज कंप्यूटर पर Chrome में खोलें।", "For free translation, open this page in Chrome on a computer.")}</p>}
              {field("title_en", x("हेडलाइन (अंग्रेजी)", "Headline (English)"), 300, { rows: 2, lang: "en" })}
              {field("summary_en", x("छोटी जानकारी (अंग्रेजी)", "Short summary (English)"), 600, { rows: 2, lang: "en" })}
              <div><label className="lb" htmlFor={`${uid}body_en`}>{x("पूरी खबर (अंग्रेजी)", "Full story (English)")}</label><textarea className="fi" id={`${uid}body_en`} rows={10} lang="en" maxLength={60_000} value={f.body_en} onChange={(e) => set({ body_en: e.target.value })} /></div>
              {f.cover_url && field("cover_alt_en", x("फोटो में क्या है (अंग्रेजी)", "What the photo shows (English)"), 300, { lang: "en" })}
              {editor ? <label className="tick"><input type="checkbox" checked={f.english_checked} disabled={!f.title_en.trim()} onChange={(e) => set({ english_checked: e.target.checked })} /><span><strong>{x("अंग्रेजी जांच ली है", "The English is checked")}</strong><br /><span className="mut">{x("जब तक यह चुना नहीं है, अंग्रेजी साइट पर हिंदी खबर दिखेगी।", "Until this is ticked, the English site shows the Hindi story.")}</span></span></label> : <p className="mut">{x("संपादक जांच के बाद अंग्रेजी चालू करेंगे।", "The editor turns the English on after checking it.")}</p>}
            </div></details>

          <details className="card" open={!!f.figure_hi}><summary><h2 style={{ display: "inline" }}>{x("बड़ा आंकड़ा", "Big number")}</h2></summary>
            <div className="pair" style={{ marginTop: 16 }}>{field("figure_hi", x("आंकड़ा (जैसे 44%)", "Number (such as 44%)"), 24)}{field("figure_note_hi", x("किस बारे में है", "What it is about"), 200)}{field("figure_en", x("आंकड़ा (अंग्रेजी)", "Number (English)"), 24)}{field("figure_note_en", x("किस बारे में है (अंग्रेजी)", "What it is about (English)"), 200)}</div></details>
        </div>

        <div className="stack">
          <section className="card stack"><h2>{x("कहां दिखे", "Where it goes")}</h2>
            <div><label className="lb" htmlFor={`${uid}section`}>{x("विभाग", "Section")}</label><select className="fi" id={`${uid}section`} value={f.section_id} onChange={(e) => set({ section_id: e.target.value })}>{sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
            <div><label className="lb" htmlFor={`${uid}place`}>{x("शहर या जगह", "City or place")}</label><select className="fi" id={`${uid}place`} value={f.place_id ?? ""} onChange={(e) => set({ place_id: e.target.value || null })}><option value="">{x("कोई नहीं", "None")}</option>{cities.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
            {editor && (city ? <div className="stack" style={{ gap: 10 }}><input className="fi" aria-label={x("शहर का नाम हिंदी में", "City name in Hindi")} placeholder="अलवर" value={city.hi} onChange={(e) => setCity({ ...city, hi: e.target.value })} /><input className="fi" lang="en" aria-label={x("शहर का नाम अंग्रेजी में", "City name in English")} placeholder="Alwar" value={city.en} onChange={(e) => setCity({ ...city, en: e.target.value })} /><button type="button" className="bt sm" disabled={busy} onClick={() => begin(async () => { const r = await addPlace(city.hi, city.en); if (!r.ok) return setNote({ text: r.error, bad: true }); setCities((c) => [...c, { id: r.id, name: r.name }]); set({ place_id: r.id }); setCity(null); })}>{x("शहर जोड़ें", "Add city")}</button></div> : <button type="button" className="bt sm" style={{ justifySelf: "start" }} onClick={() => setCity({ hi: "", en: "" })}>{x("+ नया शहर", "+ New city")}</button>)}
            {editor && <label className="tick"><input type="checkbox" checked={f.breaking} onChange={(e) => set({ breaking: e.target.checked })} /><strong>{x("ब्रेकिंग पट्टी में दिखाएं", "Show in the breaking strip")}</strong></label>}
          </section>

          {editor && <section className="card stack"><h2>{x("कब छपे", "When to publish")}</h2>
            <div className="seg" role="radiogroup" aria-label={x("कब छपे", "When to publish")} style={{ justifySelf: "start" }}><label><input type="radio" name={`${uid}when`} checked={f.when === "now"} onChange={() => set({ when: "now" })} />{isLive && !later ? x("वही समय रखें", "Keep its time") : x("अभी", "Now")}</label><label><input type="radio" name={`${uid}when`} checked={f.when === "later"} onChange={() => set({ when: "later" })} />{x("समय चुनें", "Choose a time")}</label></div>
            {f.when === "later" && <div><label className="lb" htmlFor={`${uid}at`}>{x("तारीख और समय (भारत)", "Date and time (India)")}</label><input className="fi" id={`${uid}at`} type="datetime-local" value={f.at} onChange={(e) => set({ at: e.target.value })} /></div>}
          </section>}

          <section className="card stack"><p><strong>{x("स्थिति:", "Status:")}</strong> {status}</p>
            {f.id && isLive && !later && <a className="bt" href={`${lang === "en" ? "/en" : ""}/news/${f.id}`} target="_blank" rel="noreferrer">{x("वेबसाइट पर देखें", "View on the website")}</a>}
            {f.id && (editor || !isLive) && (sure ? <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}><button type="button" className="bt p" disabled={busy} onClick={() => begin(async () => { const r = await removeStory(f.id!); if (!r.ok) return setNote({ text: r.error, bad: true }); setDirty(false); router.replace("/admin/stories"); })}>{x("हां, हमेशा के लिए हटाएं", "Yes, delete for good")}</button><button type="button" className="bt" onClick={() => setSure(false)}>{x("रहने दें", "Keep it")}</button></div> : <button type="button" className="bt" onClick={() => setSure(true)}>{x("खबर हटाएं", "Delete story")}</button>)}
            {paper && <Link className="bt" href={`/admin/epaper/${paper.id}/stories`}>{x(`अखबार देखें${paper.page ? `, पन्ना ${paper.page}` : ""}`, `See the paper${paper.page ? `, page ${paper.page}` : ""}`)}</Link>}
            <Link className="bt" href="/admin/stories">{x("सभी खबरें", "All stories")}</Link>
          </section>
        </div>
      </div>

      <div className="bar">
        <span role="status" style={{ flex: "1 1 200px", color: note?.bad ? "#FFB3C1" : "#fff", fontWeight: 600 }}>{busy ? x("हो रहा है…", "Working…") : note?.text ?? (dirty ? x("बदलाव अभी सेव नहीं हुए", "Changes not saved yet") : status)}</span>
        <button type="button" className="bt" disabled={busy || translating || uploading > 0} onClick={() => send("draft")}>{isLive ? x("वेबसाइट से हटाएं", "Take down") : x("ड्राफ्ट सेव करें", "Save draft")}</button>
        {editor ? <button type="button" className="bt p" disabled={busy || translating || uploading > 0} onClick={() => send("published")}>{f.when === "later" ? x("समय तय करें", "Schedule") : isLive && !later ? x("बदलाव छापें", "Publish changes") : x("अभी छापें", "Publish now")}</button>
          : <button type="button" className="bt p" disabled={busy || translating || uploading > 0} onClick={() => send("review")}>{x("संपादक को भेजें", "Send to the editor")}</button>}
      </div>
    </>
  );
}
