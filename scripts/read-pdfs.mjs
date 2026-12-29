// Checks a folder of newspaper PDFs: prints the date line and any letter the
// old-font converter does not know. Usage: node scripts/read-pdfs.mjs <folder> <out> <converter.mjs> <pdf.mjs>
import fs from "node:fs";
import path from "node:path";
const [folder, out, conv, lib] = process.argv.slice(2);
const pdfjs = await import(path.resolve(lib)), { convertOldFont, isOldFont, usesMacCoding, UNKNOWN } = await import(path.resolve(conv));
fs.mkdirSync(out, { recursive: true });
const odd = {};
for (const file of fs.readdirSync(folder).filter((f) => f.endsWith(".pdf"))) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(path.join(folder, file))), verbosity: 0, fontExtraProperties: true }).promise;
  const pages = [], by = {};
  for (let n = 1; n <= doc.numPages; n++) {
    const p = await doc.getPage(n); await p.getOperatorList();
    const c = await p.getTextContent({ disableNormalization: true }), v = p.getViewport({ scale: 1 });
    const items = c.items.filter((i) => i.str !== undefined).map((i) => { let f = i.fontName; try { f = p.commonObjs.get(i.fontName)?.name ?? f; } catch {} by[f] = (by[f] ?? "") + " " + i.str; return { s: i.str, f, t: i.transform.map((x) => +x.toFixed(2)), w: +i.width.toFixed(2), e: i.hasEOL }; });
    pages.push({ w: v.width, h: v.height, items });
  }
  const kind = Object.fromEntries(Object.entries(by).map(([f, s]) => [f, isOldFont(s) ? (usesMacCoding(s) ? "mac" : "win") : ""]));
  let text = "", words = 0, bad = 0;
  pages.forEach((p, n) => { text += `\n#### ${n + 1}\n`; let y = 0; for (const i of p.items) { if (!i.s) continue; const t = kind[i.f] ? convertOldFont(i.s, kind[i.f] === "mac") : i.s; for (const w of t.split(/\s+/)) { words++; if (w.includes(UNKNOWN)) bad++; } if (t.includes(UNKNOWN)) for (const w of i.s.split(/\s+/)) if (convertOldFont(w, kind[i.f] === "mac").includes(UNKNOWN)) for (const ch of w) if (convertOldFont(ch, kind[i.f] === "mac") === UNKNOWN) { const k = `${kind[i.f]} ${ch} ${ch.codePointAt(0).toString(16)}`; (odd[k] ??= { n: 0, w: new Set(), f: new Set() }).n++; if (odd[k].w.size < 5) odd[k].w.add(`${w}>${convertOldFont(w, kind[i.f] === "mac")}`); odd[k].f.add(i.f.replace(/^.*\+/, "")); } text += (Math.abs(i.t[5] - y) > 2 ? "\n" : "") + t; y = i.t[5]; } });
  fs.writeFileSync(path.join(out, file + ".txt"), text); fs.writeFileSync(path.join(out, file + ".json"), JSON.stringify({ kind, pages }));
  console.log(file, "|", text.split("\n").filter((l) => /अंक|वर्ष ?-|\d{4} *मूल्य/.test(l)).slice(0, 2).join(" ~ ").slice(0, 150), "|", (text.match(/जयपुर, ?[^\n]{0,30}20\d\d/) ?? [""])[0], "|", words, "words", bad, "unsure");
}
for (const [k, v] of Object.entries(odd).sort((a, b) => b[1].n - a[1].n)) console.log(k, v.n, [...v.f].join(","), [...v.w].join("  "));

// Spellings that cannot be right in Hindi, most common first.
const strange = {};
for (const file of fs.readdirSync(out).filter((f) => f.endsWith(".json"))) {
  const { kind, pages } = JSON.parse(fs.readFileSync(path.join(out, file), "utf8"));
  for (const p of pages) for (const i of p.items) if (kind[i.f]) for (const raw of i.s.split(/\s+/)) {
    const w = convertOldFont(raw, kind[i.f] === "mac");
    if (/^[\u0901-\u0903\u093c\u093e-\u094d]|[\u093e-\u094c\u0945]{2}|\u094d[\u093e-\u094c\u0901\u0902]|\u094d$|[\u0901\u0902]{2}|[अ-औ][\u093e-\u094d]|[\u0901\u0902][\u093e-\u094d]|\u0945(?!\u0902)/.test(w)) (strange[`${w} < ${raw}`] ??= 0, strange[`${w} < ${raw}`]++);
  }
}
const list = Object.entries(strange).sort((a, b) => b[1] - a[1]);
console.log("strange", list.reduce((n, x) => n + x[1], 0), list.length); console.log(list.slice(0, 220).map(([w, n]) => `${n} ${w}`).join(" ; "));

const seen = {};
for (const file of fs.readdirSync(out).filter((f) => f.endsWith(".json"))) {
  const { kind, pages } = JSON.parse(fs.readFileSync(path.join(out, file), "utf8"));
  for (const p of pages) for (const i of p.items) if (kind[i.f]) for (const raw of i.s.split(/\s+/)) for (const ch of new Set(raw)) { const k = `${kind[i.f]} ${ch}`; const e = (seen[k] ??= { n: 0, w: new Set() }); e.n++; if (e.w.size < 9) e.w.add(convertOldFont(raw, kind[i.f] === "mac")); }
}
console.log("letters"); for (const [k, e] of Object.entries(seen).sort((a, b) => a[1].n - b[1].n)) if (e.n < 700) console.log(k, e.n, [...e.w].join(" "));
