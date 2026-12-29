"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent } from "react";
import { Icon } from "./Icon";
import { siteText, type Lang, type Story } from "./sample";
import { play, setSound, soundOn } from "./sound";

const LAMPS = [0, 1, 2, 3, 4, 5, 6, 7];
const SLIDE_MS = 7000;

const pointer = (e: PointerEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5];
};
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.effects !== "full";
const reset = (e: PointerEvent<HTMLElement>) => { e.currentTarget.style.setProperty("--ry", "0deg"); e.currentTarget.style.setProperty("--rx", "0deg"); };
const tilt = (e: PointerEvent<HTMLElement>) => {
  if (e.pointerType === "touch" || still()) return;
  const [x, y] = pointer(e), s = e.currentTarget.style;
  s.setProperty("--ry", `${(x * 11).toFixed(2)}deg`);
  s.setProperty("--rx", `${(y * -9).toFixed(2)}deg`);
  s.setProperty("--gx", `${((x + 0.5) * 100).toFixed(0)}%`);
  s.setProperty("--gy", `${((y + 0.5) * 100).toFixed(0)}%`);
};

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

export type FrontPageProps = { lang: Lang; stories: Story[]; logo: string; soundAllowed: boolean };

export function FrontPage({ lang, stories, logo, soundAllowed }: FrontPageProps) {
  const t = siteText(lang);
  const leads = stories.filter((s) => s.img).slice(0, 4);
  const rest = stories.filter((s) => !leads.slice(0, 3).includes(s));
  const [big, ...small] = rest.filter((s) => s.img);
  const brief = rest.filter((s) => !s.img).slice(0, 3);
  const [slide, setSlide] = useState(0);
  const [auto, setAuto] = useState(false);
  const world = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const sound = useSyncExternalStore(subscribe, soundOn, () => true);

  useEffect(() => {
    const quiet = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setAuto(!quiet.matches && document.documentElement.dataset.effects !== "off");
    update();
    quiet.addEventListener("change", update);
    const seen = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); } }), { threshold: 0.08 });
    page.current?.querySelectorAll(".rv").forEach((e) => seen.observe(e));
    return () => { quiet.removeEventListener("change", update); seen.disconnect(); };
  }, []);

  useEffect(() => {
    if (!auto) return;
    const timer = setTimeout(() => setSlide((s) => (s + 1) % leads.length), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [auto, slide, leads.length]);

  const go = (to: number) => { play("tick"); setSlide((to + leads.length) % leads.length); };
  const place = (k: number) => { const d = (k - slide + leads.length) % leads.length; return d === 0 ? "b0" : d === leads.length - 1 ? "bl" : `b${Math.min(3, d)}`; };
  const toggleSound = () => { setSound(!sound); listeners.forEach((f) => f()); play("turn"); };
  const toggleDark = () => {
    const root = document.documentElement;
    const dark = root.dataset.mode === "dark" || (root.dataset.mode === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
    root.dataset.mode = dark ? "light" : "dark";
    try { localStorage.setItem("hs-mode", root.dataset.mode); } catch {}
  };
  const nav = [["#raj", t.raj], ["#epaper", t.epaper], ["#contact", t.contact]];
  const now = leads[slide];
  const [titleSize, titleMax] = lang === "hi" ? [4.1, 66] : [3.3, 54];

  return (
    <div className="hs" ref={page}>
      <header style={{ position: "sticky", top: 0, zIndex: 40, background: "var(--night)", color: "#fff", boxShadow: "0 1px 0 #37353a" }}>
        <div className="wrap" style={{ display: "flex", alignItems: "center", gap: "14px 26px", minHeight: 78, paddingBlock: 8 }}>
          <h1 style={{ margin: 0, lineHeight: 0, flex: "none" }}><img src={logo} alt={t.name} style={{ height: 58, width: "auto", maxWidth: 200, objectFit: "contain" }} /></h1>
          <nav className="nav1" aria-label={t.sections} style={{ display: "flex", gap: 4, flex: 1 }}>
            {nav.map(([href, label]) => <a key={href} className="d" href={href} style={{ padding: "11px 13px", fontSize: 19, fontWeight: 600, whiteSpace: "nowrap" }}>{label}</a>)}
          </nav>
          <div style={{ marginInlineStart: "auto", display: "flex", gap: 10, alignItems: "center" }}>
            <nav className="lang" aria-label={t.language} style={{ display: "flex", border: "1px solid #6d6a70", borderRadius: 23, padding: 2 }}>
              <a href="/" hrefLang="hi" lang="hi" aria-current={lang === "hi"}>हिंदी</a>
              <a href="/en" hrefLang="en" lang="en" aria-current={lang === "en"}>English</a>
            </nav>
            {soundAllowed && <button type="button" className="ic hide" onClick={toggleSound} aria-label={sound ? t.soundOn : t.soundOff}><Icon name={sound ? "sound" : "mute"} /></button>}
            <button type="button" className="ic hide" onClick={toggleDark} aria-label={t.dark}><Icon name="moon" /></button>
          </div>
        </div>
        <nav className="nav2" aria-label={t.sections} style={{ gap: 4, overflowX: "auto", scrollbarWidth: "none", padding: "0 20px 8px" }}>
          {nav.map(([href, label]) => <a key={href} className="d" href={href} style={{ flex: "none", padding: "9px 13px", fontSize: 19, fontWeight: 600 }}>{label}</a>)}
        </nav>
      </header>

      <main>
        <section className="hero" aria-label={t.lead}
          onPointerMove={(e) => { if (!world.current || still()) return; const [x, y] = pointer(e); world.current.style.setProperty("--wy", `${(x * -7).toFixed(2)}deg`); world.current.style.setProperty("--wx", `${(y * 3).toFixed(2)}deg`); }}
          onPointerLeave={() => { world.current?.style.setProperty("--wy", "0deg"); world.current?.style.setProperty("--wx", "0deg"); }}>
          <svg viewBox="0 0 1440 120" preserveAspectRatio="xMidYMax slice" aria-hidden="true" style={{ position: "absolute", left: 0, width: "100%", height: 110, top: "calc(48% - 109px)" }}>
            <path fill="#1a0f18" d="M0 120V88l60-14 70 10 60-20 80 18 60-12 70 14 80-10 60 8 36-6V66h8V54h8V44q0-6 6-8t6 8v10h8V40h8V28q0-7 7-9t7 9v12h8V26h8V14q0-8 9-11 9 3 9 11v12h8v14h8V28q0-7 7-9t7 9v12h8v14h8V44q0-6 6-8t6 8v10h8v12h8v14l70-12 90 16 120-26 110 22 100-12 90 14 90-20 70 12v46z" />
          </svg>
          <div className="world" ref={world}>
            <div className="gnd" aria-hidden="true"><i className="kerb" style={{ left: 6 }} /><i className="kerb" style={{ right: 6 }} /><i className="lane" /></div>
            {LAMPS.map((k) => <i key={k} className="lamp" aria-hidden="true" style={{ "--lx": k % 2 ? "-880px" : "880px", "--h": k % 2 ? "0px" : "-68px", animationDelay: `${-k}s` } as CSSProperties} />)}
            {leads.map((s, k) => (
              <button key={s.id} type="button" className={`bd ${place(k)}`} onClick={() => go(k)} aria-label={s.title} tabIndex={k === slide ? -1 : 0}>
                <img src={s.img} alt="" style={{ objectPosition: s.pos }} fetchPriority={k === 0 ? "high" : "auto"} />
              </button>
            ))}
          </div>
          <div aria-hidden="true" style={{ position: "absolute", inset: "30% 0 0", pointerEvents: "none", background: "radial-gradient(74% 112% at 0 100%, rgba(8,8,10,.9) 30%, transparent 78%), linear-gradient(transparent 20%, rgba(8,8,10,.78) 84%)" }} />
          <div className="htx">
            <div className="up" key={now.id}>
              <span className="d" style={{ display: "inline-block", background: "var(--red)", padding: "3px 14px", fontSize: 18, fontWeight: 600 }}>{now.city}</span>
              <h2 className="r" style={{ fontSize: `clamp(30px, ${titleSize}vw, ${titleMax}px)`, lineHeight: 1.2, margin: "14px 0 10px" }}>{now.title}</h2>
              <p className="hide" style={{ margin: 0, fontSize: 20, color: "#ece8e0" }}>{now.sub}</p>
            </div>
            <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 24 }}>
              <button type="button" className="ic" onClick={() => go(slide - 1)} aria-label={t.prev} style={{ borderColor: "#fff" }}><Icon name="back" /></button>
              <button type="button" className="ic" onClick={() => go(slide + 1)} aria-label={t.next} style={{ borderColor: "#fff" }}><Icon name="forward" /></button>
              <div aria-hidden="true" style={{ display: "flex", gap: 8, flex: 1, maxWidth: 300 }}>
                {leads.map((s, k) => <span key={s.id} style={{ flex: 1, height: 5, background: "rgba(255,255,255,.32)", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: k === slide ? "100%" : 0, background: "var(--gold)", transition: k === slide && auto ? `width ${SLIDE_MS}ms linear` : "none" }} /></span>)}
              </div>
            </div>
          </div>
        </section>

        <section aria-label={t.breaking} style={{ display: "flex", overflow: "hidden", background: "var(--gold)", color: "#141414" }}>
          <strong className="d" style={{ flex: "none", background: "var(--red)", color: "#fff", padding: "13px 24px", fontSize: 20, zIndex: 1 }}>{t.breaking}</strong>
          <div style={{ overflow: "hidden", flex: 1 }}><div className="tick" style={{ display: "flex", width: "max-content" }}>
            {[0, 1].map((copy) => stories.map((s) => <span key={copy + s.id} aria-hidden={copy === 1} style={{ padding: "13px 30px", whiteSpace: "nowrap", fontWeight: 600 }}>{s.title}</span>))}
          </div></div>
        </section>

        <section id="raj"><div className="wrap" style={{ paddingBlock: 72 }}>
          <h2 className="r" style={{ fontSize: "clamp(38px, 4.4vw, 64px)", lineHeight: 1.15, marginBottom: 30 }}>{t.raj}</h2>
          <div className="bento">
            {big && <article className="big tilt rv" onPointerMove={tilt} onPointerLeave={reset} style={{ position: "relative", display: "flex", alignItems: "flex-end", minHeight: 560, background: "var(--night)", color: "#fff" }}>
              <img src={big.img} alt={big.alt} loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: big.pos }} />
              <span aria-hidden="true" style={{ position: "absolute", inset: "30% 0 0", background: "linear-gradient(transparent, rgba(8,8,10,.92))" }} />
              <div className="pop" style={{ position: "relative", padding: 34 }}>
                <span className="d" style={{ display: "inline-block", background: "var(--gold)", color: "#141414", padding: "3px 13px", fontWeight: 600 }}>{big.city}</span>
                <h3 className="r" style={{ fontSize: "clamp(28px, 2.9vw, 44px)", lineHeight: 1.24, margin: "12px 0 8px" }}>{big.title}</h3>
                <span style={{ color: "#ece8e0" }}>{big.sub}</span>
              </div>
            </article>}
            {small.map((s) => (
              <article key={s.id} className="sm tilt rv" onPointerMove={tilt} onPointerLeave={reset} style={{ position: "relative", display: "flex", flexDirection: "column", background: "var(--soft)" }}>
                <img src={s.img} alt={s.alt} loading="lazy" style={{ display: "block", width: "100%", aspectRatio: "4 / 3", objectFit: "cover", objectPosition: s.pos }} />
                <div className="pop" style={{ padding: "18px 20px 22px" }}><span style={{ color: "var(--redt)", fontWeight: 600 }}>{s.city}</span><h3 className="d" style={{ fontSize: 24, lineHeight: 1.28, fontWeight: 700 }}>{s.title}</h3></div>
              </article>
            ))}
            {brief.length > 0 && <div className="brf rv" style={{ background: "var(--soft)", padding: "8px 28px" }}>
              {brief.map((s) => <div key={s.id} style={{ display: "flex", gap: 18, alignItems: "baseline", padding: "15px 0", borderBottom: "1px solid var(--line)" }}><span style={{ flex: "none", width: 62, color: "var(--redt)", fontWeight: 600 }}>{s.city}</span><h3 className="d" style={{ fontSize: 23, lineHeight: 1.3, fontWeight: 600 }}>{s.title}</h3></div>)}
            </div>}
          </div>
        </div></section>

        <section id="epaper" style={{ background: "var(--deep)", color: "#fff", overflow: "hidden" }}
          onPointerMove={(e) => { const el = e.currentTarget.querySelector<HTMLElement>(".np"); if (!el || still()) return; const [x, y] = pointer(e); el.style.setProperty("--ry", `${(x * 44).toFixed(1)}deg`); el.style.setProperty("--rx", `${(y * -22).toFixed(1)}deg`); }}>
          <div className="wrap two" style={{ paddingBlock: 80, display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 50, alignItems: "center" }}>
            <div>
              <h2 className="r" style={{ fontSize: "clamp(40px, 5.2vw, 78px)", lineHeight: 1.14 }}>{t.paperHead}</h2>
              <p style={{ margin: "18px 0 28px", fontSize: 21, maxWidth: 520 }}>{t.paperText}</p>
              <span className="d" style={{ display: "inline-flex", alignItems: "center", minHeight: 58, padding: "0 28px", border: "1px solid #fff", fontSize: 20, borderRadius: 29 }}>{t.paperSoon}</span>
            </div>
            <div style={{ display: "grid", placeItems: "center", perspective: 1400, padding: "20px 0" }}><div className="np"><img src="/sample/page1.jpg" alt="" loading="lazy" /></div></div>
          </div>
        </section>
      </main>

      <footer id="contact" style={{ background: "var(--night)", color: "#fff" }}>
        <div className="foot" aria-hidden="true" />
        <div className="wrap" style={{ paddingBlock: "50px 30px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(230px, 100%), 1fr))", gap: "34px 48px" }}>
          <div><img src={logo} alt="" style={{ width: 230, maxHeight: 90, objectFit: "contain", objectPosition: "left" }} /><p style={{ margin: "12px 0 0", color: "#d0ccc4" }}>{t.tag}<br />RNI No. RAJBIL/2012/68344</p></div>
          <div><strong className="d" style={{ fontSize: 21 }}>{t.contact}</strong><p style={{ margin: "8px 0 0", color: "#d0ccc4" }}><a href="tel:+919251439001">9251439001</a><br /><a href="tel:+919829095933">9829095933</a><br /><a href="mailto:highwaysandeshjpr@gmail.com" style={{ overflowWrap: "anywhere" }}>highwaysandeshjpr@gmail.com</a></p></div>
          <div><strong className="d" style={{ fontSize: 21 }}>{t.office}</strong><p style={{ margin: "8px 0 0", color: "#d0ccc4" }}>{t.address}</p></div>
        </div>
      </footer>
    </div>
  );
}
