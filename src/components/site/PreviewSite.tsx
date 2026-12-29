"use client";

import { useEffect, useMemo, useState } from "react";
import { arrange, frontSchema, type FrontPlan } from "@/lib/front";
import type { Issue } from "@/lib/issues";
import type { Story, Topic } from "@/lib/news";
import { isLang, type Lang } from "@/lib/site-text";
import { DEFAULT_THEME, logoOf, parseTheme, themeAttributes } from "@/lib/theme/settings";
import { FrontPage } from "./FrontPage";
import { Shell } from "./Shell";

type Source = { all: Story[]; plan: FrontPlan; alert: string; places: Topic[]; paper: Issue | null };

/** Shows the site inside the Theme and Front page editors. It listens only to our own admin page. */
export function PreviewSite({ sets }: { sets: Record<Lang, Source> }) {
  const [theme, setTheme] = useState(DEFAULT_THEME);
  const [lang, setLang] = useState<Lang>("hi");
  const [draft, setDraft] = useState<{ plan: FrontPlan; leads: number[] } | null>(null);
  useEffect(() => {
    const receive = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== window.parent || e.data?.type !== "hs-theme") return;
      setTheme(parseTheme(e.data.theme));
      setLang(isLang(e.data.lang) ? e.data.lang : "hi");
      const plan = frontSchema.safeParse(e.data.plan);
      if (plan.success && Array.isArray(e.data.leads)) setDraft({ plan: plan.data, leads: e.data.leads.map(Number) });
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
  const set = sets[lang];
  const data = useMemo(() => {
    if (!draft) return arrange(set.all, set.plan, set.alert, set.paper);
    return arrange(set.all.map((s) => { const at = draft.leads.indexOf(s.id); return { ...s, lead: at < 0 ? null : at + 1 }; }), draft.plan, set.alert, set.paper);
  }, [set, draft]);
  // Links inside the preview must not leave it.
  return (
    <div onClickCapture={(e) => { const a = (e.target as HTMLElement).closest("a"); if (a && !a.getAttribute("href")?.startsWith("#")) e.preventDefault(); }}>
      <Shell key={lang + theme.effects} lang={lang} path="/" logo={logoOf(theme).logo} soundAllowed={theme.sound} videos={data.videos.length > 0} pages={[]}><FrontPage key={data.leads.map((s) => s.id).join()} lang={lang} data={data} places={set.places} /></Shell>
    </div>
  );
}
