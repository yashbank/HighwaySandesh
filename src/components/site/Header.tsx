"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { siteText, to, type Lang } from "@/lib/site-text";
import { Icon } from "./Icon";
import { play, setSound, soundOn } from "./sound";

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

export function Header({ lang, path, logo, soundAllowed, videos }: { lang: Lang; path: string; logo: string; soundAllowed: boolean; videos: boolean }) {
  const t = siteText(lang), sound = useSyncExternalStore(subscribe, soundOn, () => true);
  const nav: [string, string][] = [["/section/rajasthan", t.rajasthan], ...(videos ? [["/videos", t.video] as [string, string]] : []), ["/section/market", t.market], ["/section/health", t.health], ["/section/editorial", t.editorial], ["/#epaper", t.epaper]];
  const toggleSound = () => { setSound(!sound); listeners.forEach((f) => f()); play("turn"); };
  const toggleDark = () => {
    const root = document.documentElement;
    const dark = root.dataset.mode === "dark" || (root.dataset.mode === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
    root.dataset.mode = dark ? "light" : "dark";
    try { localStorage.setItem("hs-mode", root.dataset.mode); } catch {}
  };
  const Logo = path === "/" ? "h1" : "div";
  const links = nav.map(([href, label]) => <Link key={href} className="d" href={to(lang, href)} aria-current={path === href ? "page" : undefined}>{label}</Link>);
  // The other language opens the same page, with the same search words.
  const other = (l: Lang, label: string) => <a href={to(l, path)} hrefLang={l} lang={l} aria-current={lang === l} onClick={(e) => { if (location.search && !e.defaultPrevented) { e.preventDefault(); location.assign(to(l, path) + location.search); } }}>{label}</a>;
  return (
    <header className="top">
      <div className="wrap" style={{ display: "flex", alignItems: "center", gap: "14px 26px", minHeight: 78, paddingBlock: 8 }}>
        <Logo style={{ margin: 0, lineHeight: 0, flex: "none" }}><Link href={to(lang, "/")}><img src={logo} alt={t.name} style={{ height: 58, width: "auto", maxWidth: 200, objectFit: "contain" }} /></Link></Logo>
        <nav className="nav1" aria-label={t.sections}>{links}</nav>
        <div style={{ marginInlineStart: "auto", display: "flex", gap: 10, alignItems: "center" }}>
          <nav className="lang" aria-label={t.language} style={{ display: "flex", border: "1px solid #6d6a70", borderRadius: 23, padding: 2 }}>{other("hi", "हिंदी")}{other("en", "English")}</nav>
          <Link className="ic" href={to(lang, "/search")} aria-label={t.search}><Icon name="search" /></Link>
          {soundAllowed && <button type="button" className="ic hide" onClick={toggleSound} aria-label={sound ? t.soundOn : t.soundOff}><Icon name={sound ? "sound" : "mute"} /></button>}
          <button type="button" className="ic hide" onClick={toggleDark} aria-label={t.dark}><Icon name="moon" /></button>
        </div>
      </div>
      <nav className="nav2" aria-label={t.sections}>{links}</nav>
    </header>
  );
}
