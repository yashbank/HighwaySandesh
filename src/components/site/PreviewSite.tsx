"use client";

import { useEffect, useState } from "react";
import { DEFAULT_THEME, logoOf, parseTheme, themeAttributes } from "@/lib/theme/settings";
import { FrontPage } from "./FrontPage";
import type { Front, Topic } from "@/lib/news";
import type { Lang } from "@/lib/site-text";
import { Shell } from "./Shell";

/** Shows the site inside the Theme page. It listens only to our own admin page. */
export function PreviewSite({ sets }: { sets: Record<Lang, { data: Front; places: Topic[] }> }) {
  const [theme, setTheme] = useState(DEFAULT_THEME);
  const [lang, setLang] = useState<Lang>("hi");
  useEffect(() => {
    const receive = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== window.parent || e.data?.type !== "hs-theme") return;
      setTheme(parseTheme(e.data.theme));
      setLang(e.data.lang === "en" ? "en" : "hi");
    };
    addEventListener("message", receive);
    window.parent.postMessage({ type: "hs-ready" }, location.origin);
    return () => removeEventListener("message", receive);
  }, []);
  useEffect(() => {
    const { style, ...data } = themeAttributes(theme), root = document.documentElement;
    Object.entries(data).forEach(([k, v]) => root.setAttribute(k, v));
    Object.entries(style).forEach(([k, v]) => root.style.setProperty(k, String(v)));
  }, [theme]);
  // Links inside the preview must not leave it.
  return <div onClickCapture={(e) => { const a = (e.target as HTMLElement).closest("a"); if (a && !a.getAttribute("href")?.startsWith("#")) e.preventDefault(); }}><Shell key={lang + theme.effects} lang={lang} path="/" logo={logoOf(theme).logo} soundAllowed={theme.sound} videos={sets[lang].data.videos.length > 0}><FrontPage lang={lang} {...sets[lang]} /></Shell></div>;
}
