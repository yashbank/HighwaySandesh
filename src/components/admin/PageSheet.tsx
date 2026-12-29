"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Box } from "@/lib/pdf/page-text";

/** Where an area sits on the page picture. Areas are in thousandths of the page width. */
export const place = (b: Box, ratio: number): CSSProperties => ({ left: `${b.x / 10}%`, width: `${b.w / 10}%`, top: `${(b.y / 10) * ratio}%`, height: `${(b.h / 10) * ratio}%` });

/** A page picture. When `onDraw` is set, dragging on it marks an area. */
export function PageSheet({ src, alt, ratio, onDraw, children }: { src: string; alt: string; ratio: number; onDraw?: (b: Box) => void; children?: ReactNode }) {
  const [area, setArea] = useState<Box | null>(null), from = useRef<{ x: number; y: number } | null>(null);
  const at = (e: React.PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(), k = 1000 / r.width; return { x: Math.min(1000, Math.max(0, (e.clientX - r.left) * k)), y: Math.min(1000 / ratio, Math.max(0, (e.clientY - r.top) * k)) }; };
  return (
    <div className={`sheet ${onDraw ? "drawing" : ""}`} style={{ aspectRatio: ratio }}
      onPointerDown={onDraw && ((e) => { if (e.button) return; from.current = at(e); e.currentTarget.setPointerCapture(e.pointerId); e.preventDefault(); })}
      onPointerMove={onDraw && ((e) => { const a = from.current; if (!a) return; const b = at(e); setArea({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) }); })}
      onPointerUp={onDraw && (() => { from.current = null; if (area && area.w > 12 && area.h > 8) onDraw({ x: Math.round(area.x), y: Math.round(area.y), w: Math.round(area.w), h: Math.round(area.h) }); setArea(null); })}
      onPointerCancel={() => { from.current = null; setArea(null); }}>
      <img src={src} alt={alt} draggable={false} />
      {children}
      {area && <span className="area" style={place(area, ratio)} />}
    </div>
  );
}
