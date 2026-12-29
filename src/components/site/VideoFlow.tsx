"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import type { Story } from "@/lib/news";
import { langOf, siteText, to, type Lang } from "@/lib/site-text";
import { Icon } from "./Icon";
import { play } from "./sound";
import { YouTube } from "./YouTube";

/** The turning row of videos. The middle one plays in place. */
export function VideoFlow({ lang, title, videos }: { lang: Lang; title: string; videos: Story[] }) {
  const t = siteText(lang), many = videos.length, [at, setAt] = useState(0), [playing, setPlaying] = useState(false);
  const go = (k: number) => { play("tick"); setPlaying(false); setAt((k + many) % many); };
  return (
    <section id="video" style={{ background: "var(--deep)", color: "#fff", overflow: "hidden" }}>
      <div className="wrap" style={{ paddingBlock: "66px 54px" }}>
        <div className="hd"><h2 className="r"><Link href={to(lang, "/videos")}>{title}</Link></h2>
          {many > 1 && <div style={{ display: "flex", gap: 10 }}><button type="button" className="ic" onClick={() => go(at - 1)} aria-label={t.prev}><Icon name="back" /></button><button type="button" className="ic" onClick={() => go(at + 1)} aria-label={t.next}><Icon name="forward" /></button></div>}
        </div>
        <div className="flow">
          {videos.map((s, k) => {
            let d = k - at; if (d > many / 2) d -= many; if (d < -many / 2) d += many;
            const front = d === 0, far = Math.abs(d), style = { "--d": d, "--a": far, zIndex: 10 - far, opacity: far > 2 ? 0 : 1, visibility: far > 2 ? "hidden" : "visible", filter: front ? "none" : "brightness(.6)" } as CSSProperties;
            if (front && playing) return <div key={s.id} className="vc" style={style}><YouTube id={s.youtube!} title={s.title} /></div>;
            return (
              <button key={s.id} type="button" className="vc" style={style} onClick={() => (front ? setPlaying(true) : go(k))} aria-label={front ? `${t.play}: ${s.title}` : s.title}>
                {s.img && <img src={s.img} alt="" loading="lazy" style={{ objectPosition: s.pos }} />}
                <span aria-hidden="true" style={{ position: "absolute", inset: "40% 0 0", background: "linear-gradient(transparent, rgba(20,2,8,.95))" }} />
                <span style={{ position: "absolute", insetInline: 20, bottom: 22 }}><span className="pl" style={{ position: "static", marginBottom: 12 }}><Icon name="play" /></span><strong className="d" lang={langOf(s)} style={{ display: "block", fontSize: 22, lineHeight: 1.28 }}>{s.title}</strong><span style={{ color: "#e4dcd2" }}>{s.label}</span></span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
