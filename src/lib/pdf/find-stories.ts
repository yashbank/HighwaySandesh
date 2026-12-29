import type { Box, Line } from "./page-text";

// Finds the stories on a newspaper page from the size, place and typing order
// of its lines. The result is a suggestion: a person checks every story.

export type Found = { box: Box; title: string; summary: string; body: string; photo: Box | null; english: boolean; section: "rajasthan" | "market" | "health" | "editorial" };

const right = (b: Box) => b.x + b.w, bottom = (b: Box) => b.y + b.h;
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(right(a), right(b)) - Math.max(a.x, b.x));
const across = (a: Box, b: Box) => Math.max(0, Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y));
export const around = (list: Box[]): Box => { const x = Math.min(...list.map((b) => b.x)), y = Math.min(...list.map((b) => b.y)); return { x, y, w: Math.max(...list.map(right)) - x, h: Math.max(...list.map(bottom)) - y }; };
export const inside = (b: Box, area: Box) => overlap(b, area) > b.w * 0.6 && across(b, area) > b.h * 0.6;

/** The size most of the text is set in. */
export function bodySize(lines: Line[]) {
  const m = new Map<number, number>();
  for (const l of lines) { const k = Math.round(l.s * 2) / 2; m.set(k, (m.get(k) ?? 0) + l.t.length); }
  return [...m].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 10;
}

type Column = { lines: Line[]; left: number; width: number };
/** Columns: lines typed one after another, each right below the one before. */
function columns(body: Line[], size: number): Column[] {
  const out: Line[][] = [];
  for (const l of body) {
    const col = out.at(-1), last = col?.at(-1), all = col && around(col);
    const follows = last && l.y > last.y && l.y - last.y < size * 2.6 && Math.abs(l.s - last.s) < size * 0.3 && overlap(l, all!) > Math.min(l.w, all!.w) * 0.5 && l.x > all!.x - size * 2.5 && right(l) < right(all!) + (col!.length < 3 ? 1e4 : size * 2.5);
    if (follows) col!.push(l); else out.push([l]);
  }
  return out.map((lines) => { const box = around(lines); return { lines, left: box.x, width: box.w }; });
}

type Flow = { cols: Column[]; box: Box };
/** Joins columns that carry one text: the next one starts to the right, or below a picture. */
function flows(cols: Column[], size: number): Flow[] {
  const out: Column[][] = [];
  for (const c of cols) {
    const before = out.at(-1)?.at(-1);
    if (before) {
      const end = before.lines.at(-1)!, start = c.lines[0];
      const midway = right(end) > before.left + before.width - size * 1.2 && !/[।?!.]["’”]?$/.test(end.t), plainStart = start.x < c.left + size * 0.7;
      const alike = Math.abs(end.s - start.s) < size * 0.25, near = c.left > before.left ? c.left - (before.left + before.width) < size * 4 : overlap(around(c.lines), around(before.lines)) > c.width * 0.5;
      const next = c.left > before.left + size && start.y < end.y + size * 2, below = Math.abs(c.left - before.left) < size * 3 && start.y > end.y && start.y - bottom(end) < size * 42;
      const samePitch = Math.abs(c.width - before.width) < size * 2 || c.lines.length < 3 || before.lines.length < 3;
      if (alike && ((midway && plainStart && (next || below)) || (next && near && samePitch && plainStart && !startsStory(start) && start.y > around(out.at(-1)!.flatMap((o) => o.lines)).y - size * 4 && c.lines.length > 2))) { out.at(-1)!.push(c); continue; }
    }
    out.push([c]);
  }
  return out.map((list) => ({ cols: list, box: around(list.flatMap((c) => c.lines)) }));
}
const startsStory = (l: Line) => /^[\u0900-\u097f\s/]{2,22}(\([^)]{1,16}\))?\s*[।]/.test(l.t);

type Head = { lines: Line[]; box: Box; size: number };
function heads(lines: Line[]): Head[] {
  const out: Line[][] = [];
  for (const l of [...lines].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const group = out.find((g) => g.some((o) => {
      const big = Math.max(o.s, l.s), gap = l.y - bottom(o), beside = big / Math.min(o.s, l.s) < 1.3 && across(o, l) > Math.min(o.h, l.h) * 0.6 && Math.max(o.x, l.x) - Math.min(right(o), right(l)) < big * 1.2;
      return beside || (gap < big * 0.75 && gap > -big && overlap(o, l) > Math.min(o.w, l.w) * 0.5 && big / Math.min(o.s, l.s) < 2.4);
    }));
    if (group) group.push(l); else out.push([l]);
  }
  return out.map((g) => ({ lines: g, box: around(g), size: Math.max(...g.map((l) => l.s)) }));
}

/** Puts spaces back where the paper squeezed them out. */
const tidy = (s: string) => s.replace(/\s+/g, " ").replace(/(?<=[a-z])&(?=[a-z])/g, "x").replace(/([।?!])(?=[\u0900-\u097fA-Z])/g, "$1 ").replace(/,(?=[\u0900-\u097f])/g, ", ").replace(/ ([।,?!])/g, "$1").trim();
const join = (a: string, b: string) => (/[a-z]-$/.test(a) && /^[a-z]/.test(b) ? a.slice(0, -1) + b : /-$/.test(a) && /[\u0900-\u097f]-$/.test(a) ? a + b : `${a} ${b}`);

/** Paragraphs from the lines of one text. A bold start becomes a small heading. */
export function paragraphs(cols: Column[], size: number): string[] {
  const out: { bold: string; text: string; open: boolean }[] = [];
  let ended = true, short = false;
  for (const c of cols) {
    const edges = c.lines.map((l) => l.x).sort((a, b) => a - b), left = edges[Math.floor(edges.length * 0.4)] ?? c.left, rights = c.lines.map(right).sort((a, b) => a - b), edge = rights[Math.floor(rights.length * 0.6)];
    for (const l of c.lines) {
      const indent = l.x - left > size * 0.6 && l.x - left < size * 4, fresh = !out.length || (ended && (indent || short)) || (l.b > 6 && ended);
      if (fresh) out.push({ bold: "", text: "", open: true });
      const p = out.at(-1)!;
      if (p.open && l.b > 0) { p.bold = p.bold ? join(p.bold, l.t.slice(0, l.b).trim()) : l.t.slice(0, l.b).trim(); if (l.b < l.t.length) { p.text = l.t.slice(l.b).trim(); p.open = false; } }
      else { p.open = false; p.text = p.text ? join(p.text, l.t) : l.t; }
      ended = /[।?!.:]["’”)]*$/.test(l.t); short = right(l) < edge - size * 1.5;
    }
  }
  return out.flatMap(({ bold, text }) => {
    const head = tidy(bold).replace(/\s*[-–:]+$/, ""), rest = tidy(text).replace(/^[-–:]\s*/, "");
    if (head.length >= 5 && head.length <= 150 && !/।$/.test(head) && (rest.length > 20 || !rest)) return [`## ${head}`, ...(rest ? [rest] : [])];
    return [tidy(`${bold} ${text}`)].filter(Boolean);
  });
}

const isEnglish = (s: string) => (s.match(/[A-Za-z]/g)?.length ?? 0) > (s.match(/[\u0900-\u097f]/g)?.length ?? 0);
const headText = (lines: Line[]) => {
  const rows: Line[][] = [];
  for (const l of [...lines].sort((a, b) => a.y - b.y)) { const row = rows.at(-1); if (row && across(row[0], l) > Math.min(row[0].h, l.h) * 0.5) row.push(l); else rows.push([l]); }
  return tidy(rows.map((r) => r.sort((a, b) => a.x - b.x).map((l) => l.t).join(" ")).reduce((a, b) => (a ? join(a, b) : b), ""));
};
/** The first sentence or two, for the summary. */
export const opening = (body: string) => {
  const first = (body.split("\n\n").find((p) => !p.startsWith("## ")) ?? "").replace(/^[\u0900-\u097f\s/]{2,24}(\([^)]{1,16}\))?\s*।\s*/, "");
  let out = "";
  for (const s of first.match(/[^।?!.]+(?:[।?!]|\.(?=\s|$)|\.(?=\S)|$)/g) ?? []) { if (out && (out + s).length > 220) break; out += s; if (out.length > 90 && /[।?!.]$/.test(out)) break; }
  return out.trim().slice(0, 400);
};

// Names printed over a whole page or column. They tell the section, and are not part of a headline.
const EDITORIAL = /^सम्?पादकीय/, BANNER = /^((सम्?पादकीय|बाजार|व्यापार|कारोबार|market|beauty|health|fitness|हेल्थ|सेहत|business|&)[\s.।:/,-]*)+$/i;
type Banner = { box: Line; section: Found["section"] };
const banners = (lines: Line[], size: number): Banner[] => lines.filter((l) => l.s > size * 1.6 && BANNER.test(l.t)).map((box) => ({ box, section: EDITORIAL.test(box.t) ? "editorial" : /health|beauty|fitness|हेल्थ|सेहत/i.test(box.t) ? "health" : "market" }));
/** The nearest banner above a story. "Editorial" counts only for the text right below it. */
const sectionOf = (all: Banner[], area: Box): Found["section"] => all.filter(({ box, section }) => box.y < area.y + 60 && (section !== "editorial" || (area.y - bottom(box) < 80 && overlap(box, area) > box.w * 0.5))).sort((a, b) => b.box.y - a.box.y)[0]?.section ?? "rajasthan";

function compose(head: Line[], cols: Column[], size: number, photo: Box | null, box: Box, section: Found["section"]): Found {
  const real = head.filter((l) => !BANNER.test(l.t)), big = Math.max(0, ...real.map((l) => l.s)), main = real.filter((l) => l.s >= big * 0.72), rest = real.filter((l) => l.s < big * 0.72);
  const body = paragraphs(cols, size).join("\n\n"), title = headText(main), sub = headText(rest);
  // Some health and market stories sit outside their own page. Many such words give them away.
  const many = (words: RegExp, least: number) => ((`${title} ${body}`.match(words)?.length ?? 0) >= least);
  const topic = section !== "rajasthan" ? section : many(/त्वचा|स्किन|इंफेक्शन|लक्षण|डाइट|विटामिन|पोषक|सेहत|बीमारी|एलर्जी|फायदेमंद|रैश|घरेलू|हेल्दी|\b(skin|diet|symptoms?|vitamins?|disease|healthy|infections?)\b/gi, 7) ? "health" : many(/सेंसेक्स|निफ्टी|शेयर बाजार|निवेशक|राजस्व|तिमाही|यूजर्स|लॉन्च|मुनाफा/g, 5) ? "market" : section;
  return { section: topic, box, title: (title || opening(body)).slice(0, 300), summary: (sub.length > 25 ? sub : opening(body)).slice(0, 600), body, photo, english: isEnglish(body || title) };
}

const isHead = (l: Line, size: number) => l.s >= size * 1.4 || (l.s >= size * 1.12 && l.b >= l.t.length - 1);
const isFrame = (l: Line, pageHeight: number) => l.y < 40 && /पृष्ठ|जयपुर|संदेश/.test(l.t) || /मूल्य|स्वत्वाधिकारी|Postal No|सम्पादक:|दूरभाष|^हिन्दी दैनिक$/.test(l.t) || l.y > pageHeight - 24;

export function findStories(all: Line[], photos: Box[], pageHeight: number): Found[] {
  const lines = all.filter((l) => !isFrame(l, pageHeight)), size = bodySize(lines);
  const signs = banners(lines, size);
  const head = heads(lines.filter((l) => isHead(l, size) && !BANNER.test(l.t))), texts = flows(columns(lines.filter((l) => !isHead(l, size)), size), size);
  // Each text belongs to the nearest headline above it.
  const own = new Map<Head, Flow[]>();
  for (const f of texts) {
    let best: Head | null = null, least = Infinity;
    for (const h of head) {
      const wide = overlap(h.box, f.box), gap = f.box.y - bottom(h.box);
      if (wide < Math.min(h.box.w, f.box.w) * 0.4 || gap < -h.size * 1.2) continue;
      if (gap < least) { least = gap; best = h; }
    }
    if (best) own.set(best, [...(own.get(best) ?? []), f]);
  }
  const used = new Set<Box>(), out: Found[] = [];
  const picked = [...own].filter(([, list]) => list.reduce((n, f) => n + f.cols.reduce((m, c) => m + c.lines.reduce((k, l) => k + l.t.length, 0), 0), 0) > 180);
  for (const [h, list] of picked) {
    const words = [...h.lines, ...list.flatMap((f) => f.cols.flatMap((c) => c.lines))].map((l) => l.t).join(" ");
    if (words.length < 600 && /(^|\s)(Mo|Ph|Mob|मो|फोन)\s*[.:-]|\d{10}/.test(words)) continue; // A small advertisement.
    const area = around([h.box, ...list.map((f) => f.box)]);
    // The picture that sits in the story, or just beside it.
    const near = photos.filter((p) => !used.has(p) && p.w > 70 && p.h > 60 && p.w * p.h < 1000 * pageHeight * 0.4)
      .filter((p) => overlap(p, area) > p.w * 0.6 && across(p, { ...area, y: area.y - size * 3, h: area.h + size * 6 }) > p.h * 0.6)
      .sort((a, b) => b.w * b.h - a.w * a.h)[0] ?? null;
    if (near) used.add(near);
    const cols = [...list].sort((a, b) => (a.box.x - b.box.x) || (a.box.y - b.box.y)).flatMap((f) => f.cols);
    out.push(compose(h.lines, cols, size, near, near ? around([area, near]) : area, sectionOf(signs, area)));
  }
  return out.sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
}

/** Makes one story from everything inside an area the person drew. */
export function storyIn(all: Line[], photos: Box[], area: Box): Found | null {
  const lines = all.filter((l) => inside(l, area));
  if (!lines.length) return null;
  const size = bodySize(lines), long = lines.filter((l) => !isHead(l, size)), big = lines.filter((l) => isHead(l, size));
  const photo = photos.filter((p) => inside(p, area) && p.w > 50 && p.h > 40).sort((a, b) => b.w * b.h - a.w * a.h)[0] ?? null;
  const parts = flows(columns(long, size), size).sort((a, b) => (Math.abs(a.box.x - b.box.x) < size * 2 ? a.box.y - b.box.y : a.box.x - b.box.x));
  return compose(big, parts.flatMap((f) => f.cols), size, photo, area, sectionOf(banners(all, bodySize(all)), area));
}
