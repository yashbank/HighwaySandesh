"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { say, type AdminLang } from "@/lib/admin-lang";
import type { FrontPlan } from "@/lib/front";
import type { Theme } from "@/lib/theme/settings";

const DEVICES = { phone: [390, 844], tablet: [820, 1180], laptop: [1440, 900] } as const;

/** The website in a small window. It shows unsaved changes; readers do not see them. */
export function SitePreview({ lang, theme, plan, leads }: { lang: AdminLang; theme: Theme; plan?: FrontPlan; leads?: number[] }) {
  const uid = useId(), x = say(lang), [device, setDevice] = useState<keyof typeof DEVICES>("phone"), [size, setSize] = useState({ w: 500, h: 700 });
  const frame = useRef<HTMLIFrameElement>(null), stage = useRef<HTMLDivElement>(null);
  const show = useCallback(() => frame.current?.contentWindow?.postMessage({ type: "hs-theme", theme, lang, plan, leads }, location.origin), [theme, lang, plan, leads]);
  useEffect(() => {
    show();
    const ready = (e: MessageEvent) => { if (e.origin === location.origin && e.source === frame.current?.contentWindow && e.data?.type === "hs-ready") show(); };
    addEventListener("message", ready);
    return () => removeEventListener("message", ready);
  }, [show]);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    if (stage.current) watch.observe(stage.current);
    return () => watch.disconnect();
  }, []);
  const [w, h] = DEVICES[device], scale = Math.min(size.w / w, size.h / h, 1);
  return (
    <div className="view">
      <div className="seg" role="radiogroup" aria-label={x("स्क्रीन", "Screen")} style={{ background: "#fff" }}>{([["phone", x("फोन", "Phone")], ["tablet", x("टैबलेट", "Tablet")], ["laptop", x("लैपटॉप", "Laptop")]] as const).map(([id, name]) => <label key={id}><input type="radio" name={`${uid}device`} checked={device === id} onChange={() => setDevice(id)} />{name}</label>)}</div>
      <div className="stage" ref={stage}><div style={{ width: w * scale, height: size.h, overflow: "hidden" }}><iframe ref={frame} src="/preview" title={x("वेबसाइट की झलक", "Website preview")} style={{ width: w, height: size.h / scale, transform: `scale(${scale})` }} /></div></div>
    </div>
  );
}
