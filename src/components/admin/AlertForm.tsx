"use client";

import { useActionState, useId } from "react";
import { saveAlert } from "@/app/(admin)/admin/(panel)/front/actions";
import { say, type AdminLang } from "@/lib/admin-lang";

/** One line that runs first in the strip under the big pictures. */
export function AlertForm({ lang, hi, en }: { lang: AdminLang; hi: string; en: string }) {
  const uid = useId(), x = say(lang), [state, submit, busy] = useActionState(saveAlert, undefined);
  return (
    <form action={submit} key={hi + en} className="card stack"><div><h2>{x("ब्रेकिंग लाइन", "Breaking line")}</h2><p className="mut">{x("यह लाइन वेबसाइट की पीली पट्टी में सबसे पहले चलती है। हटाने के लिए खाली करके सेव करें।", "This line runs first in the yellow strip on the website. To remove it, clear it and save.")}</p></div>
      <div className="pair"><div><label className="lb" htmlFor={`${uid}hi`}>{x("हिंदी", "Hindi")}</label><input className="fi" id={`${uid}hi`} name="hi" lang="hi" maxLength={200} defaultValue={hi} /></div><div><label className="lb" htmlFor={`${uid}en`}>{x("अंग्रेजी", "English")}</label><input className="fi" id={`${uid}en`} name="en" lang="en" maxLength={200} defaultValue={en} /></div></div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center" }}><button className="bt" disabled={busy}>{x("लाइन सेव करें", "Save the line")}</button>{state && <span role="status" className={state.ok ? "ok" : "err"}>{state.ok ? x("सेव हो गया", "Saved") : state.error}</span>}</div>
    </form>
  );
}
