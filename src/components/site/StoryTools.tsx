"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { siteText, type Lang } from "@/lib/site-text";
import { isSaved, toggleSaved, watchSaved, type SavedStory } from "./saved";

const none = () => () => {};

/** Listen, text size, WhatsApp and save. */
export function StoryTools({ lang, item, spoken }: { lang: Lang; item: SavedStory; spoken: string[] }) {
  const t = siteText(lang), [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null), [talking, setTalking] = useState(false), [size, setSize] = useState(20);
  const saved = useSyncExternalStore(watchSaved, () => isSaved(item.id), () => false);
  const canShare = useSyncExternalStore(none, () => location.origin, () => "");
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const pick = () => setVoice(speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang)) ?? null);
    pick();
    speechSynthesis.addEventListener("voiceschanged", pick);
    return () => { speechSynthesis.removeEventListener("voiceschanged", pick); speechSynthesis.cancel(); };
  }, [lang]);
  useEffect(() => { root.current?.closest<HTMLElement>(".story")?.style.setProperty("--read-size", `${size}px`); }, [size]);

  const speak = () => {
    speechSynthesis.cancel();
    if (talking || !voice) return setTalking(false);
    spoken.forEach((text, i) => {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice; u.lang = voice.lang; u.rate = 0.95;
      if (i === spoken.length - 1) u.onend = () => setTalking(false);
      speechSynthesis.speak(u);
    });
    setTalking(true);
  };
  return (
    <div ref={root}>
      {voice && <button type="button" className="bt red" aria-pressed={talking} onClick={speak}>{talking ? t.stop : t.listen}</button>}
      <button type="button" className="bt round" onClick={() => setSize((s) => Math.max(17, s - 2))} aria-label={t.smaller} style={{ fontSize: 15 }}>{t.letter}-</button>
      <button type="button" className="bt round" onClick={() => setSize((s) => Math.min(30, s + 2))} aria-label={t.bigger} style={{ fontSize: 20 }}>{t.letter}+</button>
      <a className="bt wa" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(`${item.title}\n${canShare}${item.href}`)}`}>{t.whatsapp}</a>
      <button type="button" className="bt" aria-pressed={saved} onClick={() => toggleSaved(item)}>{saved ? t.saved : t.save}</button>
    </div>
  );
}

/** The road line under the header fills as the reader moves down. */
export function ReadingRoad() {
  const line = useRef<HTMLElement>(null);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = 0;
      const box = line.current?.closest("main")?.querySelector(".story")?.getBoundingClientRect();
      if (!box) return;
      const span = box.height - innerHeight;
      line.current?.style.setProperty("--read", String(span > 0 ? Math.min(1, Math.max(0, -box.top / span)) : 1));
    };
    const onScroll = () => { frame ||= requestAnimationFrame(draw); };
    draw();
    addEventListener("scroll", onScroll, { passive: true });
    return () => { removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, []);
  return <div className="road" aria-hidden="true" style={{ position: "sticky", top: 78, zIndex: 30 }}><i ref={line} /></div>;
}
