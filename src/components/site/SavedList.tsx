"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { siteText, type Lang } from "@/lib/site-text";
import { noneSaved, readSaved, watchSaved } from "./saved";

export function SavedList({ lang }: { lang: Lang }) {
  const all = useSyncExternalStore(watchSaved, readSaved, noneSaved);
  if (!all.length) return <p style={{ fontSize: 20 }}>{siteText(lang).savedNone}</p>;
  return <div className="grid">{all.map((s) => <Link key={s.id} className="card" href={s.href}>{s.img && <span className="ph"><img src={s.img} alt="" loading="lazy" /></span>}<span className="tx"><span className="lab">{s.label}</span><h2 className="d link">{s.title}</h2></span></Link>)}</div>;
}
