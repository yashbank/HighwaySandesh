"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/(admin)/admin/session";

type Field = { name: string; label: string; type: string; autoComplete: string };

export function GateForm({ action, fields, button, busy }: { action: (s: FormState, f: FormData) => Promise<FormState>; fields: Field[]; button: string; busy: string }) {
  const [state, submit, pending] = useActionState(action, undefined);
  return (
    <form action={submit} className="stack" style={{ marginTop: 20 }}>
      {fields.map((f) => <div key={f.name}><label className="lb" htmlFor={f.name}>{f.label}</label><input className="fi" id={f.name} name={f.name} type={f.type} autoComplete={f.autoComplete} required /></div>)}
      {state?.error && <p className="err" role="alert">{state.error}</p>}
      <button className="bt p" disabled={pending}>{pending ? busy : button}</button>
    </form>
  );
}
