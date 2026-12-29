"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { publish, restore, saveDraft, uploadLogo } from "@/app/(admin)/admin/(panel)/theme/actions";
import { say, type AdminLang } from "@/lib/admin-lang";
import { brandFile, PALETTES, logoOf, paletteOf, type Theme } from "@/lib/theme/settings";

type Version = { id: number; theme: Theme; when: string };
const DEVICES = { phone: [390, 844], tablet: [820, 1180], laptop: [1440, 900] } as const;
const same = (a: Theme, b: Theme) => JSON.stringify(a) === JSON.stringify(b);

/** Makes a chosen picture small enough to upload, and keeps see-through areas. */
async function shrink(file: File, max: number) {
  const picture = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * k));
  canvas.height = Math.max(1, Math.round(picture.height * k));
  canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) throw new Error("no image");
  return { blob, width: canvas.width, height: canvas.height };
}

const Swatches = ({ theme, height = 44 }: { theme: Theme; height?: number }) => {
  const p = paletteOf(theme);
  return <span aria-hidden="true" style={{ display: "flex", height }}>{[p.main, p.accent, p.night, p.deep, p.soft].map((c, i) => <span key={i} style={{ flex: [3, 2, 2, 1, 1][i], background: c }} />)}</span>;
};

export function ThemeEditor({ lang, initial, live, history }: { lang: AdminLang; initial: Theme; live: Theme; history: Version[] }) {
  const x = say(lang);
  const [theme, setTheme] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [device, setDevice] = useState<keyof typeof DEVICES>("phone");
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, begin] = useTransition();
  const [uploading, setUploading] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 500, h: 700 });
  const set = (part: Partial<Theme>) => { setNote(null); setTheme((t) => ({ ...t, ...part })); };

  const show = useCallback(() => frame.current?.contentWindow?.postMessage({ type: "hs-theme", theme, lang }, location.origin), [theme, lang]);
  useEffect(() => {
    show();
    const ready = (e: MessageEvent) => { if (e.origin === location.origin && e.source === frame.current?.contentWindow && e.data?.type === "hs-ready") show(); };
    addEventListener("message", ready);
    return () => removeEventListener("message", ready);
  }, [show]);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    if (stage.current) watch.observe(stage.current);
    return () => watch.disconnect();
  }, []);
  // The draft saves itself shortly after the last change.
  useEffect(() => {
    if (busy || same(theme, saved)) return;
    const timer = setTimeout(async () => {
      const r = await saveDraft(theme);
      if (r.ok) setSaved(theme); else setNote({ text: r.error, bad: true });
    }, 900);
    return () => clearTimeout(timer);
  }, [theme, saved, busy]);

  const pickFile = async (kind: "logo" | "icon", file?: File) => {
    if (!file) return;
    setUploading(true);
    setNote(null);
    try {
      const { blob, width, height } = await shrink(file, kind === "logo" ? 1000 : 256);
      const form = new FormData();
      form.set("file", new File([blob], "logo.png", { type: "image/png" }));
      form.set("kind", kind); form.set("width", String(width)); form.set("height", String(height));
      const r = await uploadLogo(form);
      if (!r.ok) setNote({ text: r.error, bad: true });
      else setTheme((t) => {
        const own = t.logo.kind === "custom" ? t.logo : null;
        if (kind === "logo") return { ...t, logo: { kind: "custom", url: r.url, icon: own?.icon ?? null } };
        return own ? { ...t, logo: { ...own, icon: r.url } } : t;
      });
    } catch {
      setNote({ text: x("यह फोटो नहीं खुली। PNG या JPG चुनें।", "This picture did not open. Choose a PNG or JPG."), bad: true });
    } finally {
      setUploading(false);
    }
  };

  const [w, h] = DEVICES[device], scale = Math.min(size.w / w, size.h / h, 1);
  const changed = !same(theme, live), custom = theme.palette.kind === "custom" ? theme.palette : null, ownLogo = theme.logo.kind === "custom" ? theme.logo : null;
  const palettes = [["1", x("हाईवे की रात", "Highway night")], ["2", x("गुलाबी नगर", "Pink City")], ["3", x("हाईवे साइन", "Highway sign")]] as const;
  const logos = [["1", x("आज का लोगो", "Today’s logo")], ["2", x("राजमार्ग", "Rajmarg")], ["3", x("मील का पत्थर", "Milestone")]] as const;
  const fonts = [["royal", x("शाही", "Royal"), "var(--f-rozha)", 400], ["bold", x("दमदार", "Bold"), "var(--f-anek)", 800], ["classic", x("पारंपरिक", "Classic"), "var(--f-tiro)", 400]] as const;
  const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: 12, marginTop: 14 } as const;

  const choice = <K extends "textSize" | "mode" | "effects">(key: K, label: string, options: [Theme[K], string][]) => (
    <fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="lb">{label}</legend><div className="seg">
      {options.map(([value, name]) => <label key={value}><input type="radio" name={key} checked={theme[key] === value} onChange={() => set({ [key]: value } as Partial<Theme>)} />{name}</label>)}
    </div></fieldset>
  );

  return (
    <>
      <div className="theme">
        <div className="stack">
          <fieldset className="card" style={{ border: 0, margin: 0 }}><legend className="lb" style={{ float: "left", width: "100%" }}><h2>{x("लोगो", "Logo")}</h2></legend>
            <div style={{ ...grid, clear: "both" }}>
              {logos.map(([id, name]) => <label className="pick" key={id}><input type="radio" name="logo" checked={theme.logo.kind === "preset" && theme.logo.id === id} onChange={() => set({ logo: { kind: "preset", id } })} /><span style={{ display: "grid", placeItems: "center", height: 92, background: "#111113", padding: 14 }}><img src={brandFile(`logo-${id}`)} alt="" style={{ maxWidth: "100%", maxHeight: 62 }} /></span><span className="nm">{name}</span></label>)}
              <div className="pick" style={{ borderStyle: "dashed", borderColor: ownLogo ? "var(--red)" : "#8b867d" }}><input type="file" accept="image/png,image/jpeg,image/webp" aria-label={x("अपना लोगो चुनें", "Choose your own logo")} disabled={uploading} onChange={(e) => { void pickFile("logo", e.target.files?.[0]); e.target.value = ""; }} /><span style={{ display: "grid", placeItems: "center", height: 92, background: "#111113", color: "#fff", padding: 14 }}>{ownLogo ? <img src={ownLogo.url} alt="" style={{ maxWidth: "100%", maxHeight: 62 }} /> : uploading ? x("अपलोड हो रहा है…", "Uploading…") : "PNG, JPG"}</span><span className="nm">{x("अपना लोगो", "Your own logo")}</span></div>
            </div>
            {ownLogo && <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", marginTop: 14 }}><img src={logoOf(theme).icon} alt="" style={{ width: 48, height: 48, objectFit: "contain", borderRadius: 10 }} /><label className="bt sm" style={{ position: "relative" }}>{x("छोटा आइकन चुनें", "Choose the small icon")}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading} onChange={(e) => { void pickFile("icon", e.target.files?.[0]); e.target.value = ""; }} style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} /></label><span className="mut">{x("लोगो गहरे रंग की पट्टी पर दिखता है, इसलिए हल्के रंग का चुनें।", "The logo sits on a dark bar, so choose a light one.")}</span></div>}
          </fieldset>

          <fieldset className="card" style={{ border: 0, margin: 0 }}><legend style={{ float: "left", width: "100%" }}><h2>{x("रंग", "Colours")}</h2></legend>
            <div style={{ ...grid, clear: "both" }}>
              {palettes.map(([id, name]) => <label className="pick" key={id}><input type="radio" name="palette" checked={theme.palette.kind === "preset" && theme.palette.id === id} onChange={() => set({ palette: { kind: "preset", id } })} /><Swatches theme={{ ...theme, palette: { kind: "preset", id } }} height={64} /><span className="nm">{name}</span></label>)}
              <label className="pick"><input type="radio" name="palette" checked={!!custom} onChange={() => { const p = paletteOf(theme); set({ palette: { kind: "custom", main: p.main, accent: p.accent } }); }} /><Swatches theme={custom ? theme : { ...theme, palette: { kind: "custom", main: "#1F4E9E", accent: PALETTES["1"].accent } }} height={64} /><span className="nm">{x("अपने रंग", "Your own colours")}</span></label>
            </div>
            {custom && <div style={{ display: "flex", flexWrap: "wrap", gap: 18, marginTop: 16 }}>
              {(["main", "accent"] as const).map((k) => <label key={k} style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 600 }}><input type="color" value={custom[k].toLowerCase()} onChange={(e) => set({ palette: { ...custom, [k]: e.target.value.toUpperCase() } })} style={{ width: 56, height: 44, padding: 2, border: "1px solid #8b867d", borderRadius: 8, background: "#fff" }} />{k === "main" ? x("मुख्य रंग", "Main colour") : x("दूसरा रंग", "Second colour")}</label>)}
              <span className="mut">{x("टेक्स्ट पढ़ने लायक रहे, इसलिए बहुत हल्के रंग अपने आप थोड़े गहरे हो जाते हैं।", "Very light colours are darkened a little so text stays readable.")}</span></div>}
          </fieldset>

          <fieldset className="card" style={{ border: 0, margin: 0 }}><legend style={{ float: "left", width: "100%" }}><h2>{x("फॉन्ट", "Fonts")}</h2></legend>
            <div style={{ ...grid, clear: "both" }}>{fonts.map(([id, name, family, weight]) => <label className="pick" key={id}><input type="radio" name="fonts" checked={theme.fonts === id} onChange={() => set({ fonts: id })} /><span style={{ display: "grid", placeItems: "center", height: 92, fontFamily: family, fontWeight: weight, fontSize: 30, lineHeight: 1.2 }}>हाईवे संदेश</span><span className="nm">{name}</span></label>)}</div>
          </fieldset>

          <section className="card" style={{ display: "flex", flexWrap: "wrap", gap: "20px 34px" }}>
            {choice("textSize", x("अक्षरों का आकार", "Text size"), [["normal", x("सामान्य", "Normal")], ["large", x("बड़ा", "Large")]])}
            {choice("mode", x("रोशनी", "Light or dark"), [["light", x("हल्का", "Light")], ["dark", x("गहरा", "Dark")], ["auto", x("फोन के अनुसार", "Match the phone")]])}
            {choice("effects", x("3D और हलचल", "3D and motion"), [["full", x("पूरा", "Full")], ["soft", x("हल्का", "Soft")], ["off", x("बंद", "Off")]])}
            <fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="lb">{x("आवाज", "Sound")}</legend><div className="seg">{[true, false].map((v) => <label key={String(v)}><input type="radio" name="sound" checked={theme.sound === v} onChange={() => set({ sound: v })} />{v ? x("चालू", "On") : x("बंद", "Off")}</label>)}</div></fieldset>
          </section>

          <section className="card"><h2 style={{ marginBottom: 8 }}>{x("पहले के रूप", "Earlier looks")}</h2>
            {history.length === 0 && <p>{x("अभी कोई रूप प्रकाशित नहीं हुआ। वेबसाइट पर शुरुआती रूप चल रहा है।", "Nothing published yet. The website shows the starting look.")}</p>}
            {history.map((v, i) => <div className="row" key={v.id}><span style={{ display: "grid", placeItems: "center", width: 104, height: 44, background: paletteOf(v.theme).night, borderRadius: 8, padding: 6 }}><img src={logoOf(v.theme).logo} alt="" style={{ maxWidth: "100%", maxHeight: 32 }} /></span><span style={{ width: 120, borderRadius: 8, overflow: "hidden" }}><Swatches theme={v.theme} /></span><span style={{ flex: "1 1 150px" }}>{v.when}</span>
              {i === 0 ? <strong className="ok">{x("अभी चल रहा है", "Live now")}</strong> : <button type="button" className="bt sm" disabled={busy} onClick={() => begin(async () => { const r = await restore(v.id); if (r.ok) { setTheme(v.theme); setSaved(v.theme); setNote({ text: x("पुराना रूप वापस आ गया", "The earlier look is back") }); } else setNote({ text: r.error, bad: true }); })}>{x("वापस लगाएं", "Bring back")}</button>}</div>)}
          </section>
        </div>

        <div className="view">
          <div className="seg" role="radiogroup" aria-label={x("स्क्रीन", "Screen")} style={{ background: "#fff" }}>{([["phone", x("फोन", "Phone")], ["tablet", x("टैबलेट", "Tablet")], ["laptop", x("लैपटॉप", "Laptop")]] as const).map(([id, name]) => <label key={id}><input type="radio" name="device" checked={device === id} onChange={() => setDevice(id)} />{name}</label>)}</div>
          <div className="stage" ref={stage}><div style={{ width: w * scale, height: size.h, overflow: "hidden" }}><iframe ref={frame} src="/preview" title={x("वेबसाइट की झलक", "Website preview")} style={{ width: w, height: size.h / scale, transform: `scale(${scale})` }} /></div></div>
        </div>
      </div>

      <div className="bar">
        <span role="status" style={{ flex: "1 1 200px", color: note?.bad ? "#FFB3C1" : "#fff", fontWeight: 600 }}>{note?.text ?? (!changed ? x("यही रूप अभी वेबसाइट पर है", "This is the live look") : same(theme, saved) ? x("ड्राफ्ट सेव है, अभी प्रकाशित नहीं", "Draft saved, not published yet") : x("सेव हो रहा है…", "Saving…"))}</span>
        {changed && <button type="button" className="bt" disabled={busy} onClick={() => set(live)}>{x("बदलाव हटाएं", "Undo changes")}</button>}
        <button type="button" className="bt p" disabled={!changed || busy || uploading} onClick={() => begin(async () => { const r = await publish(theme); if (r.ok) { setSaved(theme); setNote({ text: x("प्रकाशित हो गया। वेबसाइट पर नया रूप आ गया है।", "Published. The new look is on the website.") }); } else setNote({ text: r.error, bad: true }); })}>{busy ? x("हो रहा है…", "Working…") : x("प्रकाशित करें", "Publish")}</button>
      </div>
    </>
  );
}
