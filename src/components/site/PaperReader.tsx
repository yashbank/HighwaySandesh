"use client";

import "./paper.css";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Issue, PaperPage } from "@/lib/issues";
import { siteText, to, type Lang } from "@/lib/site-text";
import { Icon } from "./Icon";
import { still } from "./motion";
import { play, setSound, soundOn } from "./sound";

// The e-paper: a folded newspaper that opens, and pages that bend as they turn.

type Spread = [left: number | null, right: number | null];
type Past = { slug: string; href: string; short: string; img: string };
const STRIPS = 14, SMALL_WIDTH = 1000, ZOOMS = [1, 1.7, 3];
const spreads = (n: number, wide: boolean): Spread[] => {
  if (!wide) return Array.from({ length: n }, (_, i) => [null, i]);
  const out: Spread[] = [[null, 0]];
  for (let i = 1; i < n; i += 2) out.push([i, i + 1 < n ? i + 1 : null]);
  return out;
};

export function PaperReader({ lang, issue, heading, past, logo, soundAllowed }: { lang: Lang; issue: Issue; heading: string; past: Past[]; logo: string; soundAllowed: boolean }) {
  const t = siteText(lang), { pages } = issue, ratio = pages[0].w / pages[0].h, url = (p: PaperPage) => `url("${p.small}")`;
  const [mode, setMode] = useState<"shelf" | "open" | "read">("shelf"), [sound, setOn] = useState(false), [canFull, setCanFull] = useState(false);
  const [fit, setFit] = useState({ w: 480, h: 480 / ratio, wide: true, dpr: 1 }), [at, setAt] = useState(0), [zoom, setZoom] = useState(1);
  const [turn, setTurn] = useState<{ left: number | null; right: number | null; to: number } | null>(null);
  const views = useMemo(() => spreads(pages.length, fit.wide), [pages.length, fit.wide]);
  const stage = useRef<HTMLDivElement>(null), book = useRef<HTMLDivElement>(null), leaf = useRef<HTMLDivElement>(null), fold = useRef<HTMLSpanElement>(null), next = useRef<HTMLButtonElement>(null);
  // The moving page is drawn outside React: it changes many times a second.
  const m = useRef({ busy: false, dir: 1, to: 0, t: 0, strips: [] as HTMLElement[][], frame: 0, timer: 0 as unknown as ReturnType<typeof setTimeout>, drag: null as null | { x: number; y: number; w: number; dir: number; on: boolean; edge: number; id: number; left: number; top: number } });
  const live = useRef({ at, views, fit, mode, zoom });
  useEffect(() => { live.current = { at, views, fit, mode, zoom }; });

  useEffect(() => { queueMicrotask(() => { setOn(soundOn()); setCanFull(!!document.fullscreenEnabled); }); }, []);

  const measure = useCallback(() => {
    const e = stage.current, l = live.current;
    if (!e || m.current.busy) return;
    const W = e.clientWidth, H = e.clientHeight, wide = pages.length > 1 && (W > 900 || W > H * 1.25);
    const h = Math.min(H - 32, (wide ? (W - 32) / 2 : W - 22) / ratio), w = Math.round(h * ratio);
    if (w === l.fit.w && wide === l.fit.wide) return;
    if (wide !== l.fit.wide) { const first = l.views[l.at]?.find((p) => p !== null) ?? 0; setAt(spreads(pages.length, wide).findIndex((v) => v.includes(first))); }
    setFit({ w, h: Math.round(h), wide, dpr: devicePixelRatio || 1 });
  }, [pages.length, ratio]);
  const reading = mode !== "shelf";
  useEffect(() => {
    if (!reading || !stage.current) return;
    const watch = new ResizeObserver(measure);
    watch.observe(stage.current);
    return () => watch.disconnect();
  }, [reading, measure]);
  // Nearby pages are fetched early, so a turn never shows a blank sheet.
  useEffect(() => { if (reading) for (const i of new Set([...(views[at - 1] ?? []), ...(views[at] ?? []), ...(views[at + 1] ?? [])])) if (i !== null) new Image().src = pages[i].small; }, [reading, at, views, pages]);

  const pose = (v: number) => {
    const s = m.current; s.t = v;
    const bend = Math.sin(2 * Math.PI * v) * 92 + Math.sin(Math.PI * v) * 26, base = -180 * v + Math.sin(Math.PI * v) * 20;
    let angle = 0;
    s.strips.forEach(([strip, front, back], k) => {
      const d = k ? (-bend / (STRIPS - 1)) * ((k + 1) / STRIPS) ** 0.7 : base;
      angle += d;
      strip.style.transform = `rotateY(${d.toFixed(2)}deg)`;
      const c = Math.cos((angle * Math.PI) / 180);
      front.style.setProperty("--s", Math.max(0, 0.42 * (1 - Math.abs(c)) + (c < 0.3 ? 0.08 : 0)).toFixed(3));
      back.style.setProperty("--s", Math.max(0, 0.36 * (1 - Math.abs(c))).toFixed(3));
    });
    if (leaf.current) leaf.current.style.opacity = !live.current.fit.wide && v > 0.75 ? String(Math.max(0, (1 - v) * 4)) : "1";
  };
  const build = (front: number | null, back: number | null) => {
    const el = leaf.current, out: HTMLElement[][] = [];
    if (!el) return out;
    el.textContent = "";
    let parent: HTMLElement = el;
    for (let k = 0; k < STRIPS; k++) {
      const strip = document.createElement("div"), f = document.createElement("div"), b = document.createElement("div");
      strip.className = "stp"; strip.style.width = k ? "100%" : `${100 / STRIPS}%`; strip.style.left = k ? "100%" : "0";
      f.className = "fc"; b.className = "fc bk";
      for (const [face, page, n] of [[f, front, k], [b, back, STRIPS - 1 - k]] as const) {
        if (page !== null) face.style.backgroundImage = url(pages[page]);
        face.style.backgroundSize = `${STRIPS * 100}% 100%`; face.style.backgroundPosition = `${(n / (STRIPS - 1)) * 100}% 0`;
      }
      strip.append(f, b); parent.append(strip); parent = strip; out.push([strip, f, b]);
    }
    return out;
  };
  /** Picks up a page. Returns false when there is none in that direction. */
  const lift = (dir: number) => {
    const s = m.current, l = live.current, a = l.views[l.at], b = l.views[l.at + dir];
    if (s.busy || l.mode !== "read" || !b) return false;
    s.busy = true; s.dir = dir; s.to = l.at + dir;
    s.strips = build(dir > 0 ? a[1] : b[1], dir > 0 ? b[0] : a[0]);
    pose(dir > 0 ? 0 : 1);
    setTurn({ left: dir > 0 ? a[0] : b[0], right: dir > 0 ? b[1] : a[1], to: s.to });
    return true;
  };
  const drop = (done: boolean) => {
    const s = m.current, from = s.t, goal = (s.dir > 0) === done ? 1 : 0, time = 950 * Math.max(0.35, Math.abs(goal - from));
    const end = () => {
      if (done) { setAt(s.to); stage.current?.scrollTo({ top: 0 }); }
      setTurn(null);
      s.timer = setTimeout(() => { if (leaf.current) leaf.current.textContent = ""; s.strips = []; s.busy = false; measure(); }, 50);
    };
    if (still()) return end();
    let t0 = 0;
    const run = (now: number) => {
      t0 ||= now;
      const u = Math.min(1, (now - t0) / time), e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      pose(from + (goal - from) * e);
      if (u < 1) s.frame = requestAnimationFrame(run); else end();
    };
    s.frame = requestAnimationFrame(run);
  };
  const go = (dir: number) => { if (lift(dir)) { play("turn"); drop(true); } };
  const setSize = (z: number) => {
    const e = stage.current;
    if (!e || z === zoom || m.current.busy) return;
    const cx = (e.scrollLeft + e.clientWidth / 2) / e.scrollWidth, top = e.scrollTop / e.scrollHeight;
    setZoom(z);
    requestAnimationFrame(() => requestAnimationFrame(() => { e.scrollLeft = cx * e.scrollWidth - e.clientWidth / 2; e.scrollTop = top * e.scrollHeight; }));
  };

  const shut = useCallback(() => {
    const s = m.current;
    cancelAnimationFrame(s.frame); clearTimeout(s.timer);
    s.busy = false; s.strips = []; s.drag = null;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    setMode("shelf"); setAt(0); setTurn(null); setZoom(1);
  }, []);
  const open = () => {
    play("unfold");
    // The phone's back button closes the paper before it leaves the page.
    history.pushState(null, "", "#read");
    setMode("open"); setAt(0); setZoom(1);
    m.current.timer = setTimeout(() => { setMode("read"); next.current?.focus({ preventScroll: true }); }, still() ? 0 : 1200);
  };
  const close = () => { play("unfold"); if (location.hash === "#read") history.back(); else shut(); };
  useEffect(() => {
    const back = () => { if (live.current.mode !== "shelf" && location.hash !== "#read") shut(); };
    addEventListener("popstate", back);
    const s = m.current;
    return () => { removeEventListener("popstate", back); cancelAnimationFrame(s.frame); clearTimeout(s.timer); s.busy = false; };
  }, [shut]);
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => { keys.current = (e) => { if (mode !== "read" || e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === "Escape" && !document.fullscreenElement) close(); else if (zoom === 1 && e.key === "ArrowRight") go(1); else if (zoom === 1 && e.key === "ArrowLeft") go(-1); }; });
  useEffect(() => { const on = (e: KeyboardEvent) => keys.current(e); addEventListener("keydown", on); return () => removeEventListener("keydown", on); }, []);

  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = m.current, box = book.current, st = stage.current;
    if (e.button || s.busy || !box || !st || (zoom > 1 && e.pointerType === "touch")) return;
    const r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
    s.drag = { x: e.clientX, y: e.clientY, w: r.width, dir: fit.wide ? (x > 0.5 ? 1 : -1) : 0, on: false, edge: x > 0.9 ? 1 : x < 0.1 ? -1 : 0, id: e.pointerId, left: st.scrollLeft, top: st.scrollTop };
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = m.current, g = s.drag;
    if (!g) return;
    const dx = e.clientX - g.x;
    if (zoom > 1) { if (e.buttons) stage.current?.scrollTo(g.left - dx, g.top - (e.clientY - g.y)); return; }
    if (!g.on) {
      if (Math.abs(dx) < 8) return;
      const dir = dx < 0 ? 1 : -1;
      if ((g.dir && g.dir !== dir) || !lift(dir)) { s.drag = null; return; }
      g.on = true; play("turn");
      try { book.current?.setPointerCapture(g.id); } catch { /* The finger is already up. */ }
    }
    const k = Math.min(0.96, Math.max(0.02, (s.dir > 0 ? -dx : dx) / (g.w * 0.9)));
    pose(s.dir > 0 ? k : 1 - k);
  };
  const up = () => { const s = m.current, g = s.drag; s.drag = null; if (!g || zoom > 1) return; if (g.on) drop((s.dir > 0 ? s.t : 1 - s.t) > 0.22); else if (g.edge) go(g.edge); };

  const look = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!fold.current || e.pointerType === "touch" || still()) return;
    const r = e.currentTarget.getBoundingClientRect();
    fold.current.style.setProperty("--ry", `${(((e.clientX - r.left) / r.width - 0.5) * 16).toFixed(1)}deg`);
    fold.current.style.setProperty("--rx", `${(((e.clientY - r.top) / r.height - 0.5) * -14).toFixed(1)}deg`);
  };
  const soundButton = soundAllowed && <button type="button" className="ic" aria-pressed={sound} aria-label={sound ? t.soundOn : t.soundOff} onClick={() => { setSound(!sound); setOn(!sound); if (!sound) play("turn"); }}><Icon name={sound ? "sound" : "mute"} /></button>;

  const now = views[at] ?? views[0], target = turn ? views[turn.to] : now, left = turn ? turn.left : now[0], right = turn ? turn.right : now[1];
  const pw = fit.w * zoom, ph = fit.h * zoom, both = fit.wide && !(zoom > 1 && !turn && now.includes(null)), x0 = both ? pw : 0, sharp = pw * fit.dpr > SMALL_WIDTH * 1.25, numbers = target.filter((n) => n !== null).map((n) => n + 1);
  const shift = fit.wide && zoom === 1 ? (target[0] === null ? -pw / 2 : target[1] === null ? pw / 2 : 0) : 0;
  const sheet = (i: number | null, side: "L" | "R") => i !== null && <div key={`${side}${i}`} className={`pg pg${side}`} style={{ left: side === "L" ? 0 : x0, width: pw, backgroundImage: url(pages[i]) }}><img src={sharp && !turn ? pages[i].src : pages[i].small} alt={`${t.pageNo(i + 1)}, ${issue.date}`} draggable={false} /></div>;

  if (!reading) return (
    <div className="ep"><div className="shelf" onPointerMove={look}>
      <div className="topbar"><Link href={to(lang, "/")} aria-label={t.goHome}><Icon name="back" size={22} /><img src={logo} alt={t.name} /></Link>{soundButton}</div>
      <main className="duo">
        <div className="words"><p className="d" style={{ fontSize: 22, fontWeight: 600, color: "var(--gold)" }}>{heading}{issue.number && `, ${issue.number}`}</p>
          <h1 className="r" style={{ fontSize: "clamp(36px, 5vw, 70px)", lineHeight: 1.16, margin: "6px 0 14px" }}>{issue.date}</h1>
          <p style={{ marginBottom: 26, fontSize: 20, color: "#f3dfe2" }}>{t.paperLead(pages.length)}</p>
          <button type="button" className="d start" onClick={open}>{t.startReading}</button>
          {past.length > 1 && <><p style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, marginTop: 34, fontWeight: 600 }}>{t.pastIssues}<Link href={to(lang, "/epaper/all")} style={{ textDecoration: "underline", minHeight: 44, display: "inline-flex", alignItems: "center" }}>{t.allIssues}</Link></p>
            <ul className="past">{past.map((p) => <li key={p.slug}><Link className="old" href={p.href} aria-current={p.slug === issue.slug ? "page" : undefined}><img src={p.img} alt="" loading="lazy" />{p.short}</Link></li>)}</ul></>}
        </div>
        <button type="button" className="big" onClick={open} aria-label={t.startReading}><span className="fold" ref={fold} style={{ "--ar2": `${ratio * 2}` } as React.CSSProperties}><i className="under" /><i className="es" /><i className="ed" /><i style={{ backgroundImage: url(pages[0]) }} /></span></button>
      </main>
    </div></div>
  );
  return (
    <div className="ep">
      <div className="stage" ref={stage}><div className="zone">
        <div className={`book ${zoom === 1 ? "fit" : "near"}`} ref={book} style={{ width: (both ? 2 : 1) * pw, height: ph, translate: `${shift}px 0` }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDoubleClick={() => setSize(zoom === 1 ? ZOOMS[1] : 1)}>
          {mode === "open" ? <div className="rise" style={{ left: x0, width: pw }}><i className="half" style={{ backgroundImage: url(pages[0]) }} /><i className="half flap"><b style={{ backgroundImage: url(pages[0]) }} /><b /></i></div> : <>{sheet(left, "L")}{sheet(right, "R")}</>}
          <div className="leaf" ref={leaf} style={{ left: x0, width: pw }} />
        </div>
      </div></div>
      <div className="tools" role="toolbar" aria-label={t.epaper}>
        <button type="button" className="ic" onClick={close} aria-label={t.closePaper}><Icon name="close" /></button><span className="sp" />
        <button type="button" className="ic" onClick={() => go(-1)} disabled={at === 0} aria-label={t.prevPage}><Icon name="back" /></button>
        <strong className="d" aria-live="polite" style={{ fontSize: 20, fontWeight: 600 }}>{numbers.join("-")} / {pages.length}</strong>
        <button type="button" ref={next} className="ic go" onClick={() => go(1)} disabled={at === views.length - 1} aria-label={t.nextPage}><Icon name="forward" /></button><span className="sp" />
        <button type="button" className="ic" onClick={() => setSize(ZOOMS[ZOOMS.indexOf(zoom) - 1])} disabled={zoom === 1} aria-label={t.zoomOut}><Icon name="minus" /></button>
        <button type="button" className="ic" onClick={() => setSize(ZOOMS[ZOOMS.indexOf(zoom) + 1])} disabled={zoom === ZOOMS.at(-1)} aria-label={t.zoomIn}><Icon name="plus" /></button>
        {soundButton}
        {canFull && <button type="button" className="ic wide" aria-label={t.fullScreen} onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}><Icon name="full" /></button>}
      </div>
    </div>
  );
}
