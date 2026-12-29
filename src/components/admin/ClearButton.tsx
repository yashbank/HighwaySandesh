"use client";

import { useActionState, useState } from "react";
import { clearUnused } from "@/app/(admin)/admin/(panel)/storage/actions";
import { say, type AdminLang } from "@/lib/admin-lang";

export function ClearButton({ lang }: { lang: AdminLang }) {
  const x = say(lang), [state, submit, busy] = useActionState(clearUnused, undefined), [sure, setSure] = useState(false);
  return (
    <form action={submit} style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
      {sure ? <><button className="bt p" disabled={busy}>{x("हां, हमेशा के लिए हटाएं", "Yes, delete for good")}</button><button type="button" className="bt" onClick={() => setSure(false)}>{x("रहने दें", "Keep them")}</button></> : <button type="button" className="bt" onClick={() => setSure(true)}>{x("ये फोटो हटाएं", "Remove these photos")}</button>}
      {state && <span role="status" className={state.error ? "err" : "ok"}>{state.error ?? state.done}</span>}
    </form>
  );
}
