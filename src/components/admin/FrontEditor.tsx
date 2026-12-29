"use client";

import { useMemo, useState, useTransition } from "react";
import { saveFront } from "@/app/(admin)/admin/(panel)/front/actions";
import { say, type AdminLang } from "@/lib/admin-lang";
import { DEFAULT_PLAN, partName, type FrontPlan, type Part } from "@/lib/front";
import type { Theme } from "@/lib/theme/settings";
import { Icon } from "../site/Icon";
import { SitePreview } from "./SitePreview";

type Pick = { id: number; title: string; img: string; pos: string; lead: number | null };

export function FrontEditor({ lang, plan: first, stories, theme }: { lang: AdminLang; plan: FrontPlan; stories: Pick[]; theme: Theme }) {
  const x = say(lang), firstLeads = useMemo(() => stories.filter((s) => s.lead).sort((a, b) => a.lead! - b.lead!).map((s) => s.id).slice(0, 5), [stories]);
  const [plan, setPlan] = useState(first), [leads, setLeads] = useState(firstLeads), [saved, setSaved] = useState(JSON.stringify([first, firstLeads])), [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null), [busy, begin] = useTransition(), [all, setAll] = useState(false);
  // A newer copy from the server replaces this one, unless something here is not saved yet.
  const server = JSON.stringify([first, firstLeads]), [given, setGiven] = useState(server);
  if (server !== given) { setGiven(server); if (JSON.stringify([plan, leads]) === saved) { setPlan(first); setLeads(firstLeads); setSaved(server); } }
  const change = (next: FrontPlan) => { setNote(null); setPlan(next); };
  const move = (i: number, by: number) => { const order = [...plan.order]; [order[i], order[i + by]] = [order[i + by], order[i]]; change({ ...plan, order }); };
  const rename = (part: Part, l: "hi" | "en", text: string) => change({ ...plan, names: { ...plan.names, [part]: { hi: "", en: "", ...plan.names[part], [l]: text } } });
  const pick = (id: number) => { setNote(null); setLeads((v) => (v.includes(id) ? v.filter((o) => o !== id) : v.length < 5 ? [...v, id] : v)); };
  const dirty = JSON.stringify([plan, leads]) !== saved, shown = all ? stories : stories.filter((s, i) => i < 12 || leads.includes(s.id));
  return (
    <>
      <div className="theme slim">
        <div className="stack">
          <section className="card"><h2>{x("ऊपर की बड़ी खबरें", "Big stories at the top")}</h2><p className="mut">{x("जिस क्रम में चुनेंगे, उसी क्रम में दिखेंगी। 5 तक चुनें। कुछ न चुनने पर सबसे नई खबरें दिखेंगी।", "They show in the order you pick them. Pick up to 5. If you pick none, the newest stories show.")}</p>
            <div className="leads">{shown.map((s) => { const at = leads.indexOf(s.id); return <button key={s.id} type="button" className="lead" aria-pressed={at >= 0} disabled={at < 0 && leads.length >= 5} onClick={() => pick(s.id)}><img src={s.img} alt="" loading="lazy" style={{ objectPosition: s.pos }} />{at >= 0 && <b>{at + 1}</b>}<span>{s.title}</span></button>; })}</div>
            {!all && stories.length > shown.length && <button type="button" className="bt" style={{ marginTop: 14 }} onClick={() => setAll(true)}>{x("और खबरें दिखाएं", "Show more stories")}</button>}
            {!stories.length && <p>{x("फोटो वाली कोई छपी खबर नहीं है।", "There are no published stories with a photo.")}</p>}</section>
          <section className="card"><h2 style={{ marginBottom: 6 }}>{x("पेज के हिस्से", "Parts of the page")}</h2>
            {plan.order.map((part, i) => { const label = partName(lang, part, DEFAULT_PLAN), on = !plan.off.includes(part); return (
              <div className="part" key={part} role="group" aria-label={label}>
                <button type="button" className="sq" disabled={i === 0} onClick={() => move(i, -1)} aria-label={x(`${label}: ऊपर करें`, `${label}: move up`)}><Icon name="up" size={18} /></button><button type="button" className="sq" disabled={i === plan.order.length - 1} onClick={() => move(i, 1)} aria-label={x(`${label}: नीचे करें`, `${label}: move down`)}><Icon name="down" size={18} /></button>
                <input className="fi" lang="hi" maxLength={60} value={plan.names[part]?.hi ?? ""} placeholder={partName("hi", part, DEFAULT_PLAN)} aria-label={x(`${label}: हिंदी नाम`, `${label}: Hindi name`)} onChange={(e) => rename(part, "hi", e.target.value)} />
                <input className="fi en" lang="en" maxLength={60} value={plan.names[part]?.en ?? ""} placeholder={partName("en", part, DEFAULT_PLAN)} aria-label={x(`${label}: अंग्रेजी नाम`, `${label}: English name`)} onChange={(e) => rename(part, "en", e.target.value)} />
                <button type="button" className={`sw ${on ? "on" : ""}`} role="switch" aria-checked={on} aria-label={x(`${label}: पेज पर दिखाएं`, `${label}: show on the page`)} onClick={() => change({ ...plan, off: on ? [...plan.off, part] : plan.off.filter((p) => p !== part) })} />
              </div>); })}
            <p className="mut" style={{ marginTop: 10 }}>{x("जिस हिस्से में कोई खबर नहीं होती, वह अपने आप छिप जाता है।", "A part with no stories hides by itself.")}</p></section>
        </div>
        <SitePreview lang={lang} theme={theme} plan={plan} leads={leads} />
      </div>
      <div className="bar"><span role="status" style={{ flex: "1 1 200px", color: note?.bad ? "#FFB3C1" : "#fff", fontWeight: 600 }}>{note?.text ?? (dirty ? x("बदलाव अभी सेव नहीं हुए", "Changes not saved yet") : x("यही पेज अभी वेबसाइट पर है", "This is the live page"))}</span>
        {dirty && <button type="button" className="bt" disabled={busy} onClick={() => { const [p, l] = JSON.parse(saved) as [FrontPlan, number[]]; setNote(null); setPlan(p); setLeads(l); }}>{x("बदलाव हटाएं", "Undo changes")}</button>}
        <button type="button" className="bt p" disabled={!dirty || busy} onClick={() => begin(async () => { const now = JSON.stringify([plan, leads]), r = await saveFront(plan, leads); if (r.ok) { setSaved(now); setNote({ text: x("सेव हो गया। वेबसाइट बदल गई है।", "Saved. The website has changed.") }); } else setNote({ text: r.error, bad: true }); })}>{busy ? x("हो रहा है…", "Working…") : x("वेबसाइट पर लगाएं", "Put on the website")}</button></div>
    </>
  );
}
