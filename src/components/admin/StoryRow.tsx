"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { publishNow } from "@/app/(admin)/admin/(panel)/stories/actions";

export type RowProps = { id: number; img: string | null; pos: string; title: string; about: string; status: { text: string; tone: string }; tags: string[]; publish?: string; view?: { href: string; text: string } };

export function StoryRow({ id, img, pos, title, about, status, tags, publish, view }: RowProps) {
  const router = useRouter(), [busy, begin] = useTransition(), [error, setError] = useState("");
  return (
    <div className="item">
      {img ? <img src={img} alt="" loading="lazy" style={{ objectPosition: pos }} /> : <span className="none" />}
      <div style={{ minWidth: 0 }}><Link className="t" href={`/admin/stories/${id}`}>{title}</Link><div style={{ display: "flex", flexWrap: "wrap", gap: "6px 10px", alignItems: "center", marginTop: 6 }}><span className={`chip ${status.tone}`}>{status.text}</span>{tags.map((t) => <span className="chip" key={t}>{t}</span>)}<span className="mut">{about}</span></div>{error && <p className="err" role="alert">{error}</p>}</div>
      <div className="acts">
        {publish && <button type="button" className="bt sm p" disabled={busy} onClick={() => begin(async () => { const r = await publishNow(id); if (r.ok) router.refresh(); else setError(r.error); })}>{publish}</button>}
        {view && <a className="bt sm" href={view.href} target="_blank" rel="noreferrer">{view.text}</a>}
      </div>
    </div>
  );
}
