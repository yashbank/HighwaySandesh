// Saved stories stay on the reader's own phone or computer. Nothing is sent.
export type SavedStory = { id: number; title: string; label: string; href: string; img: string | null };
const KEY = "hs-saved", EMPTY: SavedStory[] = [];
const listeners = new Set<() => void>();
let raw: string | null = null, list = EMPTY;

const fine = (s: SavedStory) => typeof s?.id === "number" && typeof s.title === "string" && typeof s.label === "string" && /^\/(en\/)?news\//.test(s.href) && (s.img === null || /^(\/[a-z]|https:\/\/)/.test(s.img));
export function readSaved(): SavedStory[] {
  try {
    const now = localStorage.getItem(KEY);
    if (now !== raw) { raw = now; const all = JSON.parse(now ?? "[]"); list = Array.isArray(all) ? all.filter(fine) : EMPTY; }
  } catch { list = EMPTY; }
  return list;
}
export const noneSaved = () => EMPTY;
export const isSaved = (id: number) => readSaved().some((s) => s.id === id);
export const watchSaved = (fn: () => void) => { listeners.add(fn); addEventListener("storage", fn); return () => { listeners.delete(fn); removeEventListener("storage", fn); }; };
export function toggleSaved(item: SavedStory) {
  const rest = readSaved().filter((s) => s.id !== item.id);
  try { localStorage.setItem(KEY, JSON.stringify(rest.length < readSaved().length ? rest : [item, ...rest].slice(0, 100))); } catch {}
  listeners.forEach((f) => f());
}
