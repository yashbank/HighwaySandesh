// Prints the stories found in every PDF of a folder. Usage: node try-stories.mjs <folder> <pdf.mjs>
import fs from "node:fs";
import path from "node:path";
import { codings, isBankLine, mastHead, toLines, type Box, type Piece } from "../src/lib/pdf/page-text";
import { findStories } from "../src/lib/pdf/find-stories";
import { readPage } from "../src/lib/pdf/read-page";
const [folder, lib, only] = process.argv.slice(2), pdfjs = await import(path.resolve(lib));
let total = 0;
for (const file of fs.readdirSync(folder).filter((f) => f.endsWith(".pdf") && (!only || f.includes(only)))) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(path.join(folder, file))), verbosity: 0, fontExtraProperties: true }).promise, pages: { w: number; h: number; pieces: Piece[]; photos: Box[] }[] = [];
  for (let n = 1; n <= doc.numPages; n++) pages.push(await readPage(await doc.getPage(n), pdfjs.OPS));
  const code = codings(pages.flatMap((p) => p.pieces)), crop = pages.map((p) => { const t = p.pieces.filter((q) => q.text.trim()); return [Math.min(...t.map((q) => q.x)), Math.max(...t.map((q) => q.x + q.w)), Math.min(...t.map((q) => q.y - q.size))]; });
  const x0 = Math.min(...crop.map((c) => c[0])), k = 1000 / (Math.max(...crop.map((c) => c[1])) - x0), y0 = Math.min(...crop.map((c) => c[2])), put = (b: Box) => ({ x: (b.x - x0) * k, y: (b.y - y0) * k, w: b.w * k, h: b.h * k });
  pages.forEach((p, i) => {
    const lines = toLines(p.pieces.map((q) => ({ ...q, x: (q.x - x0) * k, y: (q.y - y0) * k, w: q.w * k, size: q.size * k })), code), found = findStories(lines, p.photos.map(put), (p.h - 2 * y0) * k);
    if (!i) console.log(`\n==== ${file} ${JSON.stringify(mastHead(lines))}`);
    const inStories = found.reduce((n, f) => n + f.body.length, 0), all = lines.reduce((n, l) => n + l.t.length, 0); total += found.length;
    console.log(`-- page ${i + 1}: ${found.length} stories, ${Math.round((inStories / all) * 100)}% of the text${lines.some((l) => isBankLine(l.t)) ? ", bank: " + lines.filter((l) => isBankLine(l.t)).map((l) => l.t.replace(/\d{4,}/g, (d) => "#".repeat(d.length))).join(" | ") : ""}`);
    for (const f of found) console.log(`  ${f.section[0]}${f.photo ? "P" : "-"} ${f.body.length} ${f.title.slice(0, 90)} | ${f.body.slice(0, 40).replace(/\n/g, "¶")} … ${f.body.slice(-28).replace(/\n/g, "¶")}`);
  });
}
console.log("total", total);
