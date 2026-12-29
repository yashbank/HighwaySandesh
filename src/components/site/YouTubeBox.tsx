"use client";

import { useState } from "react";
import { Icon } from "./Icon";
import { YouTube } from "./YouTube";

export function YouTubeBox({ id, title, img, label }: { id: string; title: string; img: string | null; label: string }) {
  const [on, setOn] = useState(false);
  return (
    <div style={{ position: "relative", aspectRatio: "16 / 9", marginBottom: 28, background: "#111", overflow: "hidden" }}>
      {on ? <YouTube id={id} title={title} /> : <button type="button" onClick={() => setOn(true)} aria-label={`${label}: ${title}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", padding: 0, border: 0, background: "none", cursor: "pointer" }}>{img && <img src={img} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}<span className="pl" style={{ width: 76, height: 76, left: 24, bottom: 24 }}><Icon name="play" size={30} /></span></button>}
    </div>
  );
}
