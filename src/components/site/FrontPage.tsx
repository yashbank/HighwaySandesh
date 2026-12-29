"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { partName, type Front, type Part } from "@/lib/front";
import type { Topic } from "@/lib/news";
import { langOf, siteText, to, type Lang } from "@/lib/site-text";
import { PhotoCard } from "./Cards";
import { Icon } from "./Icon";
import { pointer, still, tilt } from "./motion";
import { play } from "./sound";
import { VideoFlow } from "./VideoFlow";

const LAMPS = [0, 1, 2, 3, 4, 5, 6, 7];
const SLIDE_MS = 7000;

export function FrontPage({ lang, data, places }: { lang: Lang; data: Front; places: Topic[] }) {
  const t = siteText(lang), page = useRef<HTMLDivElement>(null);
  const [city, setCity] = useState("");
  const local = city ? [...data.leads, ...data.rajasthan].filter((s, i, all) => s.placeId === city && all.findIndex((o) => o.id === s.id) === i) : data.rajasthan;
  const [big, ...rest] = local.filter((s) => s.img), small = rest.slice(0, 4), brief = local.filter((s) => !s.img).slice(0, small.length > 2 ? 6 : 3);
  const cities = places.filter((p) => [...data.leads, ...data.rajasthan].some((s) => s.placeId === p.id));

  useEffect(() => {
    const seen = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); } }), { threshold: 0.08 });
    page.current?.querySelectorAll(".rv:not(.in)").forEach((e) => seen.observe(e));
    return () => seen.disconnect();
  }, [city]);

  const name = (p: Part) => partName(lang, p, data.plan);
  const parts: Record<Part, ReactNode> = {
    rajasthan: data.rajasthan.length > 0 && <section id="raj"><div className="wrap" style={{ paddingBlock: 72 }}>
        <div className="hd"><h2 className="r"><Link href={to(lang, "/section/rajasthan")}>{name("rajasthan")}</Link></h2>
          {cities.length > 1 && <div className="pills">{[{ id: "", name: t.all }, ...cities].map((c) => <button key={c.id} type="button" className="pill" aria-pressed={c.id === city} onClick={() => { play("tick"); setCity(c.id); }}>{c.name}</button>)}</div>}
        </div>
        <div className="bento" key={city}>
          {big && <Link href={big.href} className={`${small.length || brief.length ? "big" : "solo"} tilt rv`} {...tilt} style={{ position: "relative", display: "flex", alignItems: "flex-end", minHeight: 560, background: "var(--night)", color: "#fff" }}>
            <img src={big.img!} alt={big.alt} loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: big.pos }} />
            <span aria-hidden="true" style={{ position: "absolute", inset: "30% 0 0", background: "linear-gradient(transparent, rgba(8,8,10,.92))" }} />
            <span className="pop bigt" style={{ position: "relative" }}>
              <span className="d" style={{ display: "inline-block", background: "var(--gold)", color: "#141414", padding: "3px 13px", fontWeight: 600 }}>{big.label}</span>
              <h3 className="r" lang={langOf(big)} style={{ fontSize: "clamp(28px, 2.9vw, 44px)", lineHeight: 1.24, margin: "12px 0 8px" }}>{big.title}</h3>
              <span lang={langOf(big)} style={{ color: "#ece8e0" }}>{big.sub}</span>
            </span>
          </Link>}
          {small.map((s) => <PhotoCard key={s.id} story={s} />)}
          {brief.length > 0 && <div className="brf rv" style={{ background: "var(--soft)", padding: "8px 28px" }}>
            {brief.map((s) => <Link key={s.id} href={s.href} style={{ display: "flex", gap: 18, alignItems: "baseline", padding: "15px 0", borderBottom: "1px solid var(--line)" }}><span style={{ flex: "none", width: 76, color: "var(--redt)", fontWeight: 600 }}>{s.label}</span><h3 className="d link" lang={langOf(s)} style={{ fontSize: 23, lineHeight: 1.3, fontWeight: 600 }}>{s.title}</h3></Link>)}
          </div>}
        </div>
      </div></section>,
    video: data.videos.length > 0 && <VideoFlow lang={lang} title={name("video")} videos={data.videos} />,
    epaper: data.paper && <section id="epaper" style={{ background: "var(--soft)", overflow: "hidden" }}
        onPointerMove={(e) => { const el = e.currentTarget.querySelector<HTMLElement>(".np"); if (!el || still()) return; const [x, y] = pointer(e); el.style.setProperty("--ry", `${(x * 44).toFixed(1)}deg`); el.style.setProperty("--rx", `${(y * -22).toFixed(1)}deg`); }}>
        <div className="wrap two" style={{ paddingBlock: 80, display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 50, alignItems: "center" }}>
          <div>
            <h2 className="r" style={{ fontSize: "clamp(40px, 5.2vw, 78px)", lineHeight: 1.14 }}>{name("epaper")}</h2>
            <p style={{ margin: "18px 0 28px", fontSize: 21, maxWidth: 520 }}>{t.paperText}</p>
            <Link className="bt red d" href={to(lang, "/epaper")} style={{ minHeight: 60, padding: "0 34px", fontSize: 22, borderRadius: 30 }}>{t.startReading}</Link>
            <p style={{ margin: "16px 0 0", fontWeight: 600 }}>{data.paper.date}</p>
          </div>
          <div style={{ display: "grid", placeItems: "center", perspective: 1400, padding: "20px 0" }}><Link href={to(lang, "/epaper")} aria-label={t.startReading}><div className="np" style={{ height: "auto", aspectRatio: `${data.paper.pages[0].w} / ${data.paper.pages[0].h}` }}><img src={data.paper.pages[0].small} alt="" loading="lazy" /></div></Link></div>
        </div>
      </section>,
    market: data.market.length > 0 && <section id="market"><div className="wrap" style={{ paddingBlock: 72 }}>
        <div className="hd"><h2 className="r"><Link href={to(lang, "/section/market")}>{name("market")}</Link></h2></div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))", gap: "0 40px" }}>
          {data.market.map((s) => <Link key={s.id} className="rv" href={s.href} lang={langOf(s)} style={{ display: "block", borderTop: "5px solid var(--gold)", padding: "20px 0 26px" }}><span className="r" style={{ display: "block", fontSize: "clamp(46px, 4.4vw, 74px)", lineHeight: 1.15, color: "var(--redt)" }}>{s.figure || t.fresh}</span><h3 className="d link" style={{ fontSize: 26, lineHeight: 1.28, fontWeight: 700, margin: "8px 0" }}>{s.title}</h3><span style={{ color: "var(--mut)" }}>{s.sub}</span></Link>)}
        </div>
      </div></section>,
    health: data.health.length > 0 && <section id="health" style={{ background: "var(--soft)" }}><div className="wrap" style={{ paddingBlock: 72 }}>
        <div className="hd"><h2 className="r"><Link href={to(lang, "/section/health")}>{name("health")}</Link></h2></div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(340px, 100%), 1fr))", gap: 28 }}>
          {data.health.map((s) => <Link key={s.id} className="card wide tilt rv" href={s.href} lang={langOf(s)} {...tilt}>{s.img && <span className="ph"><img src={s.img} alt={s.alt} loading="lazy" style={{ objectPosition: s.pos }} /></span>}<span className="pop tx"><h3 className="d link">{s.title}</h3><span className="mu">{s.sub}</span></span></Link>)}
        </div>
      </div></section>,
    editorial: data.editorial && <section id="editorial"><div className="wrap rv" lang={langOf(data.editorial)} style={{ paddingBlock: 80, display: "flex", flexWrap: "wrap", gap: "40px 64px", alignItems: "center" }}>
        {data.editorial.img && <img src={data.editorial.img} alt={data.editorial.alt} loading="lazy" style={{ width: 250, height: 312, objectFit: "cover", objectPosition: data.editorial.pos, border: "8px solid var(--soft)" }} />}
        <div style={{ flex: "1 1 min(420px, 100%)" }}><p className="d" style={{ color: "var(--redt)", fontSize: 23, fontWeight: 700 }}><Link href={to(lang, "/section/editorial")}>{name("editorial")}</Link></p><h2 className="r" style={{ fontSize: "clamp(42px, 5.4vw, 80px)", lineHeight: 1.14, margin: "4px 0 16px" }}><Link className="link" href={data.editorial.href}>{data.editorial.title}</Link></h2><p style={{ margin: "0 0 16px", fontSize: 21, maxWidth: 760 }}>{data.editorial.sub}</p><strong>{t.editor}</strong></div>
      </div></section>,
    notice: <section id="notice"><div className="wrap" style={{ paddingBlock: "20px 72px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))", gap: 24 }}>
        <div style={{ background: "var(--night)", color: "#fff", padding: 34 }}><h2 className="r" style={{ fontSize: 34, lineHeight: 1.2 }}>{name("notice")}</h2><p style={{ margin: "8px 0 20px", color: "#d9d5cd" }}>{t.noticeText}</p><a href="https://wa.me/919251439001" style={{ display: "inline-flex", alignItems: "center", minHeight: 50, padding: "0 28px", background: "var(--gold)", color: "#141414", fontWeight: 700, borderRadius: 25 }}>WhatsApp 9251439001</a></div>
        <div style={{ border: "2px dashed var(--mut)", minHeight: 190, display: "grid", placeItems: "center", padding: 20 }}><span className="d" style={{ fontSize: 24, fontWeight: 600 }}>{t.ad}</span></div>
      </div></section>,
  };

  return (
    <div ref={page}>
      {data.leads.length ? <Hero lang={lang} data={data} /> : <div className="wrap" style={{ paddingBlock: 120, textAlign: "center" }}><p className="r" style={{ fontSize: 40 }}>{t.soon}</p></div>}

      {data.plan.order.filter((p) => !data.plan.off.includes(p)).map((p) => <Fragment key={p}>{parts[p]}</Fragment>)}
    </div>
  );
}

function Hero({ lang, data }: { lang: Lang; data: Front }) {
  const t = siteText(lang), leads = data.leads, many = leads.length;
  const [slide, setSlide] = useState(0), [auto, setAuto] = useState(false), world = useRef<HTMLDivElement>(null), title = useRef<HTMLAnchorElement>(null);
  const [titleSize, titleMax] = lang === "hi" ? [4.1, 66] : [3.3, 54], now = leads[slide % many];

  useEffect(() => {
    const quiet = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setAuto(many > 1 && !quiet.matches && document.documentElement.dataset.effects !== "off");
    update();
    quiet.addEventListener("change", update);
    return () => quiet.removeEventListener("change", update);
  }, [many]);
  useEffect(() => {
    if (!auto) return;
    const timer = setTimeout(() => setSlide((s) => (s + 1) % many), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [auto, slide, many]);

  const go = (k: number) => { play("tick"); setSlide((k + many) % many); };
  const place = (k: number) => { const d = (k - slide + many) % many; return d === 0 ? "b0" : many > 2 && d === many - 1 ? "bl" : `b${Math.min(3, d)}`; };

  return (
    <>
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
            <button key={s.id} type="button" className={`bd ${place(k)}`} onClick={() => (k === slide ? title.current?.click() : go(k))} aria-label={s.title} tabIndex={k === slide ? -1 : 0}>
              <img src={s.img!} alt="" style={{ objectPosition: s.pos }} fetchPriority={k === 0 ? "high" : "auto"} />
            </button>
          ))}
        </div>
        <div aria-hidden="true" style={{ position: "absolute", inset: "30% 0 0", pointerEvents: "none", background: "radial-gradient(74% 112% at 0 100%, rgba(8,8,10,.9) 30%, transparent 78%), linear-gradient(transparent 20%, rgba(8,8,10,.78) 84%)" }} />
        <div className="htx">
          <Link ref={title} className="up" key={now.id} href={now.href} style={{ display: "block" }}>
            <span className="d" style={{ display: "inline-block", background: "var(--red)", padding: "3px 14px", fontSize: 18, fontWeight: 600 }}>{now.label}</span>
            <h2 className="r" style={{ fontSize: `clamp(30px, ${titleSize}vw, ${titleMax}px)`, lineHeight: 1.2, margin: "14px 0 10px" }} lang={langOf(now)}>{now.title}</h2>
            <p className="hide" lang={langOf(now)} style={{ margin: 0, fontSize: 20, color: "#ece8e0" }}>{now.sub}</p>
          </Link>
          <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 24 }}>
            <button type="button" className="ic" onClick={() => go(slide - 1)} aria-label={t.prev} style={{ borderColor: "#fff" }}><Icon name="back" /></button>
            <button type="button" className="ic" onClick={() => go(slide + 1)} aria-label={t.next} style={{ borderColor: "#fff" }}><Icon name="forward" /></button>
            <div aria-hidden="true" style={{ display: "flex", gap: 8, flex: 1, maxWidth: 300 }}>
              {leads.map((s, k) => <span key={s.id} style={{ flex: 1, height: 5, background: "rgba(255,255,255,.32)", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: k === slide ? "100%" : 0, background: "var(--gold)", transition: k === slide && auto ? `width ${SLIDE_MS}ms linear` : "none" }} /></span>)}
            </div>
          </div>
        </div>
      </section>
      <section aria-label={t.latest} style={{ display: "flex", overflow: "hidden", background: "var(--gold)", color: "#141414" }}>
        <strong className="d" style={{ flex: "none", background: "var(--red)", color: "#fff", padding: "13px 24px", fontSize: 20, zIndex: 1 }}>{data.alert || data.ticker.some((s) => s.breaking) ? t.breaking : t.latest}</strong>
        <div style={{ overflow: "hidden", flex: 1 }}><div className="tick" style={{ display: "flex", width: "max-content" }}>
          {[0, 1].map((copy) => <Fragment key={copy}>{data.alert && <strong aria-hidden={copy === 1} style={{ padding: "13px 30px", whiteSpace: "nowrap" }}>{data.alert}</strong>}{data.ticker.map((s) => <Link key={s.id} href={s.href} lang={langOf(s)} aria-hidden={copy === 1} tabIndex={copy === 1 ? -1 : undefined} style={{ padding: "13px 30px", whiteSpace: "nowrap", fontWeight: 600 }}>{s.title}</Link>)}</Fragment>)}
        </div></div>
      </section>
    </>
  );
}
