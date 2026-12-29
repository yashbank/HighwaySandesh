"use client";

import { useActionState } from "react";
import { addPerson, newPassword, updatePerson, type TeamState } from "@/app/(admin)/admin/(panel)/team/actions";
import { roleName, say, type AdminLang } from "@/lib/admin-lang";

const ROLES = ["owner", "editor", "reporter"];

function Result({ lang, state }: { lang: AdminLang; state: TeamState }) {
  const x = say(lang);
  if (!state) return null;
  if (state.error) return <p className="err" role="alert">{state.error}</p>;
  if (state.password) return (
    <div role="status" style={{ padding: "14px 18px", background: "#fdf0cf", borderRadius: 10, width: "100%" }}>
      <strong>{state.password.email}</strong><br />{x("शुरुआती पासवर्ड:", "First password:")} <code style={{ fontSize: 20, userSelect: "all" }}>{state.password.value}</code><br />
      {x("यह सिर्फ एक बार दिखता है। इसे उस व्यक्ति को दें। पहली बार लॉगिन पर नया पासवर्ड बनाना होगा।", "It is shown only once. Give it to that person. They must set a new one at first sign-in.")}
    </div>
  );
  return <p className="ok" role="status">{state.done}</p>;
}

export function AddPerson({ lang }: { lang: AdminLang }) {
  const x = say(lang), [state, submit, busy] = useActionState(addPerson, undefined);
  return (
    <form action={submit} className="card stack"><h2>{x("नया व्यक्ति जोड़ें", "Add a person")}</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14, alignItems: "end" }}>
        <div><label className="lb" htmlFor="name">{x("नाम", "Name")}</label><input className="fi" id="name" name="name" maxLength={80} required /></div>
        <div><label className="lb" htmlFor="email">{x("ईमेल", "Email")}</label><input className="fi" id="email" name="email" type="email" required /></div>
        <div><label className="lb" htmlFor="role">{x("काम", "Role")}</label><select className="fi" id="role" name="role" defaultValue="reporter">{ROLES.map((r) => <option key={r} value={r}>{roleName(lang, r)}</option>)}</select></div>
        <button className="bt p" disabled={busy}>{x("जोड़ें", "Add")}</button>
      </div><Result lang={lang} state={state} />
    </form>
  );
}

export function Person({ lang, person, me }: { lang: AdminLang; me: boolean; person: { id: string; email: string; full_name: string; role: string; active: boolean } }) {
  const x = say(lang), [state, save, busy] = useActionState(updatePerson, undefined), [reset, renew, renewing] = useActionState(newPassword, undefined);
  return (
    <div className="row"><span style={{ flex: "1 1 220px" }}><strong style={{ display: "block" }}>{person.full_name || person.email}{me && x(" (आप)", " (you)")}</strong><span className="mut">{person.email}</span></span>
      <form action={save} key={person.role + person.active} style={{ display: "flex", flexWrap: "wrap", gap: 10 }}><input type="hidden" name="id" value={person.id} />
        <select className="fi" name="role" aria-label={x("काम", "Role")} defaultValue={person.role} style={{ width: 140 }}>{ROLES.map((r) => <option key={r} value={r}>{roleName(lang, r)}</option>)}</select>
        <select className="fi" name="active" aria-label={x("खाता", "Account")} defaultValue={person.active ? "yes" : "no"} style={{ width: 120 }}><option value="yes">{x("चालू", "On")}</option><option value="no">{x("बंद", "Off")}</option></select>
        <button className="bt" disabled={busy}>{x("सेव करें", "Save")}</button></form>
      {!me && <form action={renew}><input type="hidden" name="id" value={person.id} /><button className="bt" disabled={renewing}>{x("नया पासवर्ड दें", "Give a new password")}</button></form>}
      <Result lang={lang} state={state} /><Result lang={lang} state={reset} />
    </div>
  );
}
