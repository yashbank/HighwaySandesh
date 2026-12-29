"use client";

import Link from "next/link";
import type { Story } from "@/lib/news";
import { langOf } from "@/lib/site-text";
import { Icon } from "./Icon";
import { tilt } from "./motion";

export function PhotoCard({ story: s, className = "sm rv", heading: H = "h3" }: { story: Story; className?: string; heading?: "h2" | "h3" }) {
  return (
    <Link href={s.href} className={`card tilt ${className}`} {...tilt}>
      {s.img && <span className="ph"><img src={s.img} alt={s.alt} loading="lazy" style={{ objectPosition: s.pos }} />{s.kind === "video" && <span className="pl"><Icon name="play" /></span>}</span>}
      <span className="pop tx">
        <span className="lab">{s.label}</span>
        <H className="d link" lang={langOf(s)}>{s.title}</H>
        {!s.img && s.sub && <span className="mu" lang={langOf(s)}>{s.sub}</span>}
      </span>
    </Link>
  );
}
