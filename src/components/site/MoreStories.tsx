"use client";

import { useState } from "react";
import type { Story } from "@/lib/news";
import { siteText, type Lang } from "@/lib/site-text";
import { PhotoCard } from "./Cards";

/** Adds older stories below the first page. */
export function MoreStories({ lang, query, last, size }: { lang: Lang; query: string; last: { at: string; id: number }; size: number }) {
  const t = siteText(lang), [list, setList] = useState<Story[]>([]), [state, setState] = useState<"ready" | "busy" | "failed" | "end">("ready");
  const load = async () => {
    setState("busy");
    const from = list.at(-1) ?? last;
    try {
      const r = await fetch(`/api/stories?lang=${lang}&${query}&at=${encodeURIComponent(from.at)}&id=${from.id}`);
      if (!r.ok) throw new Error(String(r.status));
      const next = (await r.json()) as Story[];
      setList((l) => [...l, ...next]);
      setState(next.length < size ? "end" : "ready");
    } catch { setState("failed"); }
  };
  return (
    <>
      {list.length > 0 && <div className="grid" style={{ marginTop: 24 }}>{list.map((s) => <PhotoCard key={s.id} story={s} className="" heading="h2" />)}</div>}
      {state !== "end" && <p style={{ textAlign: "center", margin: "36px 0 0" }}><button type="button" className="bt" disabled={state === "busy"} onClick={load} style={{ minHeight: 54, paddingInline: 34 }}>{state === "busy" ? t.loading : t.more}</button></p>}
      <p role="status" style={{ textAlign: "center", margin: "10px 0 0" }}>{state === "failed" ? t.failed : ""}</p>
    </>
  );
}
