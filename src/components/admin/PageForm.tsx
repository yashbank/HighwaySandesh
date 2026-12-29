"use client";

import { useActionState } from "react";
import { savePage } from "@/app/(admin)/admin/(panel)/pages/actions";
import { say, type AdminLang } from "@/lib/admin-lang";

type Page = { id: string; title_hi: string; title_en: string; body_hi: string; body_en: string; sample: boolean };

export function PageForm({ lang, page }: { lang: AdminLang; page: Page }) {
  const x = say(lang), [state, submit, busy] = useActionState(savePage, undefined);
  const side = (l: "hi" | "en", title: string, body: string) => (
    <div className="stack" style={{ gap: 12 }}><div><label className="lb" htmlFor={`${page.id}-t-${l}`}>{title}</label><input className="fi" id={`${page.id}-t-${l}`} name={`title_${l}`} lang={l} required maxLength={80} defaultValue={page[`title_${l}`]} /></div><div><label className="lb" htmlFor={`${page.id}-b-${l}`}>{body}</label><textarea className="fi" id={`${page.id}-b-${l}`} name={`body_${l}`} lang={l} rows={14} maxLength={40_000} defaultValue={page[`body_${l}`]} /></div></div>
  );
  return (
    <details className="card"><summary><h2 style={{ display: "inline" }}>{lang === "hi" ? page.title_hi : page.title_en}</h2> {page.sample && <span className="chip wait">{x("नमूना", "Sample")}</span>}</summary>
      <form action={submit} className="stack" style={{ marginTop: 18 }}><input type="hidden" name="id" value={page.id} />
        <div className="pair">{side("hi", x("शीर्षक (हिंदी)", "Title (Hindi)"), x("लेख (हिंदी)", "Text (Hindi)"))}{side("en", x("शीर्षक (अंग्रेजी)", "Title (English)"), x("लेख (अंग्रेजी)", "Text (English)"))}</div>
        <label className="tick"><input type="checkbox" name="final" value="yes" defaultChecked={!page.sample} /><span><strong>{x("यह अंतिम लेख है", "This text is final")}</strong><br /><span className="mut">{x("चुनने पर पेज से “नमूना” का निशान हट जाएगा।", "Ticking this removes the “sample” mark from the page.")}</span></span></label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center" }}><button className="bt p" disabled={busy}>{x("सेव करें", "Save")}</button><a className="bt" href={`${lang === "en" ? "/en" : ""}/info/${page.id}`} target="_blank" rel="noreferrer">{x("पेज देखें", "View page")}</a>{state && <span role="status" className={state.error ? "err" : "ok"}>{state.error ?? state.done}</span>}</div>
      </form></details>
  );
}
