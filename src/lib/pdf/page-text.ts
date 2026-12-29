import { convertOldFont, isOldFont, usesMacCoding } from "./old-font";

// Turns the loose pieces of text in a newspaper PDF into lines with a place on
// the page. All places are in thousandths of the page width, so they fit the
// page picture at any size.

export type Piece = { text: string; font: string; bold: boolean; x: number; y: number; w: number; size: number };
export type Box = { x: number; y: number; w: number; h: number };
/** `b` is how many letters at the start are bold. `f` marks the text box chain it was typed in. */
export type Line = Box & { s: number; t: string; b: number };

export type Coding = "mac" | "win" | "";
/** Decides for each font of the whole paper how its letters are stored. */
export function codings(pieces: Piece[]): Map<string, Coding> {
  const all = new Map<string, string>();
  for (const p of pieces) all.set(p.font, `${all.get(p.font) ?? ""} ${p.text}`);
  return new Map([...all].map(([font, text]) => [font, isOldFont(text) ? (usesMacCoding(text) ? "mac" : "win") : ""]));
}

const read = (raw: string, coding: Coding) => (coding ? convertOldFont(raw, coding === "mac") : raw);

/** Set lines often have wide gaps between words, so a line ends where the typing moves to another height. Pieces keep the order they were typed in; that order tells which columns belong together. */
export function toLines(pieces: Piece[], coding: Map<string, Coding>): Line[] {
  const lines: Line[] = [];
  let now: { parts: { raw: string; font: string; bold: boolean; short: boolean }[]; x: number; y: number; r: number; size: number; chars: Map<number, number> } | null = null;
  const close = () => {
    if (!now) return;
    let t = "", b = 0, lead = true;
    for (const p of now.parts) { const s = read(p.raw, coding.get(p.font) ?? ""); if (lead && (p.bold || !s.trim())) b = t.length + s.length; else lead = false; t += s; }
    const from = t.length - t.trimStart().length, text = t.trim().replace(/\s+/g, " "), s = Math.round([...now.chars].sort((p, q) => q[1] - p[1])[0][0] * 10) / 10;
    // The letters stand on y; accents reach above the size, tails below it.
    if (text) lines.push({ x: Math.round(now.x), y: Math.round(now.y - s * 0.95), w: Math.round(now.r - now.x), h: Math.round(s * 1.25), s, t: text, b: Math.max(0, Math.min(text.length, b - from)) });
    now = null;
  };
  for (const p of pieces) {
    if (!p.text) continue;
    const blank = !p.text.trim(), gap = now ? p.x - now.r : 0;
    if (now && Math.abs(p.y - now.y) < Math.max(now.size, p.size) * 0.3 && gap > -now.size * 0.6 && gap < now.size * 3.2) {
      const last = now.parts.at(-1)!, loose = p.text.length < 3 && last.short, space = gap > now.size * (loose ? 0.7 : 0.18) && !/\s$/.test(last.raw) && !/^\s/.test(p.text) ? " " : "";
      if (last.font === p.font) { last.raw += space + p.text; last.short = p.text.length < 3; } else now.parts.push({ raw: space + p.text, font: p.font, bold: p.bold, short: p.text.length < 3 });
      now.r = Math.max(now.r, p.x + p.w); now.size = Math.max(now.size, p.size);
    } else {
      if (blank) continue;
      close();
      now = { parts: [{ raw: p.text, font: p.font, bold: p.bold, short: p.text.length < 3 }], x: p.x, y: p.y, r: p.x + p.w, size: p.size, chars: new Map() };
    }
    if (!blank) now!.chars.set(p.size, (now!.chars.get(p.size) ?? 0) + p.text.length);
  }
  close();
  return lines;
}

// Bank details -----------------------------------------------------------------
const BANK = [/\b[A-Z]{4}\s?0[A-Z0-9]{6}\b/, /(?<!\d)\d{11,18}(?!\d)/, /[\w.-]+@(ok\w+|ybl|ibl|axl|upi|paytm|apl|sbi|icici|hdfcbank)\b/i];
const PHONE = /(?<!\d)(\+?91[\s-]?)?[6-9]\d{9}(?!\d)|(?<!\d)0\d{2,4}[\s-]\d{6,8}(?!\d)/g;
/** True when a line prints a bank account number, bank code or payment address. */
export const isBankLine = (text: string) => { const t = text.replace(PHONE, ""); return BANK.some((r) => r.test(t)) || /(?<!\d)\d{9,10}(?!\d)/.test(t) && /खाता|a\/c|account/i.test(t); };

// Date line ----------------------------------------------------------------------
const MONTHS = ["जनवरी", "फरवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितम्बर", "अक्टूबर", "नवम्बर", "दिसम्बर"];
const plain = (s: string) => s.normalize("NFC").replace(/ं/g, "म्").replace(/[ािीुूेैोौ़ँ]/g, "").replace(/म्ब/g, "ब").replace(/्/g, "");
const KEYS = MONTHS.map(plain);
/** Reads the date, year number and issue number printed at the top of the paper. */
export function mastHead(lines: Line[]): { day: string | null; volume: number | null; number: string; daily: boolean } {
  let day: string | null = null;
  for (const l of lines) {
    const m = /(\d{1,2})\s+([\u0900-\u097f]+),?\s*(20\d\d)/.exec(l.t), k = m ? KEYS.indexOf(plain(m[2])) : -1;
    if (!m || k < 0 || !/जयपुर|वार/.test(l.t) || +m[1] < 1 || +m[1] > 31) continue;
    day = `${m[3]}-${String(k + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    break;
  }
  const top = lines.find((l) => /वर्ष\s*-?\s*\d+.*अंक/.test(l.t))?.t ?? "";
  return { day, volume: Number(/वर्ष\s*-?\s*(\d+)/.exec(top)?.[1]) || null, number: (/अंक\s*-?\s*(\d+|विशेषांक)/.exec(top)?.[1] ?? "").trim(), daily: /प्रात/.test(top) };
}
