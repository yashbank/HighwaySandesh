import { codings, isBankLine, mastHead, toLines, type Box, type Line } from "./page-text";
import { readPage } from "./read-page";

// Opens a newspaper PDF in the browser of the person who adds it. The PDF
// itself is never uploaded: only page pictures, with bank details covered.

export type PageText = { lines: Line[]; photos: Box[] };
export type Picture = { big: Blob; small: Blob; w: number; h: number };
export type Paper = { mast: ReturnType<typeof mastHead>; count: number; hidden: number; page(n: number): Promise<{ picture: Picture; text: PageText }>; close(): void };

const BIG = 2000, SMALL = 1000, MOST = 1_700_000;
// This way of drawing keeps going when the person looks at another tab.
const QUICK = "print";
export class NotAPaper extends Error {}

const canvasOf = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.round(w); c.height = Math.round(h); return c; };
const toBlob = (c: HTMLCanvasElement, type: string, q: number) => new Promise<Blob | null>((done) => c.toBlob(done, type, q));
async function pack(c: HTMLCanvasElement) {
  for (const q of [0.82, 0.72, 0.6, 0.45]) {
    let b = await toBlob(c, "image/webp", q);
    if (b?.type !== "image/webp") b = await toBlob(c, "image/jpeg", q);
    if (b && b.size <= MOST) return b;
  }
  throw new Error("The page picture is too large");
}
/** Makes the two sizes of a page picture. */
export async function pictures(c: HTMLCanvasElement): Promise<Picture> {
  const s = canvasOf(SMALL, (SMALL * c.height) / c.width), g = s.getContext("2d")!;
  g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, s.width, s.height);
  return { big: await pack(c), small: await pack(s), w: c.width, h: c.height };
}
/** Paints over areas with the colour of the paper around them. Areas are in thousandths of the width. */
export function cover(c: HTMLCanvasElement, areas: Box[]) {
  const g = c.getContext("2d")!, k = c.width / 1000;
  for (const a of areas) {
    const x = Math.max(0, Math.floor(a.x * k)), y = Math.max(0, Math.floor(a.y * k));
    const [r, gr, b] = g.getImageData(Math.max(0, x - 2), Math.min(c.height - 1, y + 2), 1, 1).data;
    g.fillStyle = r + gr + b > 380 ? `rgb(${r} ${gr} ${b})` : "#fff";
    g.fillRect(x, y, Math.ceil(a.w * k), Math.ceil(a.h * k));
  }
}

export async function openPaper(file: File): Promise<Paper> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf/worker.mjs";
  const task = pdfjs.getDocument({ data: await file.arrayBuffer(), standardFontDataUrl: "/pdf/standard_fonts/", wasmUrl: "/pdf/wasm/", iccUrl: "/pdf/iccs/", fontExtraProperties: true, verbosity: 0 });
  let doc: Awaited<typeof task.promise>;
  try { doc = await task.promise; } catch { throw new NotAPaper(); }
  if (doc.numPages > 60) { void task.destroy(); throw new NotAPaper(); }

  const raw: Awaited<ReturnType<typeof readPage>>[] = [];
  for (let n = 1; n <= doc.numPages; n++) raw.push(await readPage(await doc.getPage(n) as unknown as Parameters<typeof readPage>[0], pdfjs.OPS as unknown as Record<string, number>));
  // Find the printed area, so the white border around the page is cut off. All pages get the same cut.
  const edge = { l: 1, t: 1, r: 0, b: 0 };
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n), view = page.getViewport({ scale: 500 / raw[n - 1].w }), c = canvasOf(view.width, view.height), g = c.getContext("2d", { willReadFrequently: true })!;
    await page.render({ canvas: c, canvasContext: g, viewport: view, intent: QUICK }).promise;
    const { data, width, height } = g.getImageData(0, 0, c.width, c.height), dark = (x: number, y: number) => { const i = (y * width + x) * 4; return data[i] + data[i + 1] + data[i + 2] < 690; };
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (dark(x, y)) { edge.l = Math.min(edge.l, x / width); edge.r = Math.max(edge.r, (x + 1) / width); edge.t = Math.min(edge.t, y / height); edge.b = Math.max(edge.b, (y + 1) / height); }
  }
  if (edge.r <= edge.l || edge.b <= edge.t) Object.assign(edge, { l: 0, t: 0, r: 1, b: 1 });
  const pad = 0.012, left = Math.max(0, edge.l - pad), right = Math.min(1, edge.r + pad), top = Math.max(0, edge.t - pad), bottom = Math.min(1, edge.b + pad);

  const coding = codings(raw.flatMap((p) => p.pieces));
  const texts = raw.map((p) => {
    const x0 = left * p.w, y0 = top * p.h, k = 1000 / ((right - left) * p.w), high = (bottom - top) * p.h * k;
    const lines = toLines(p.pieces.map((q) => ({ ...q, x: (q.x - x0) * k, y: (q.y - y0) * k, w: q.w * k, size: q.size * k })), coding).filter((l) => l.x > -20 && l.x < 1000 && l.y > -20 && l.y < high);
    const photos = p.photos.map((b) => { const x = Math.max(0, (b.x - x0) * k), y = Math.max(0, (b.y - y0) * k); return { x: Math.round(x), y: Math.round(y), w: Math.round(Math.min(1000, (b.x + b.w - x0) * k) - x), h: Math.round(Math.min(high, (b.y + b.h - y0) * k) - y) }; }).filter((b) => b.w > 40 && b.h > 30);
    const bank = lines.filter((l) => isBankLine(l.t));
    return { lines: lines.filter((l) => !bank.includes(l)), photos, hide: bank.map((l) => ({ x: l.x - 6, y: l.y - l.s * 0.15, w: l.w + 12, h: l.h + l.s * 0.3 })) };
  });

  return {
    mast: mastHead(texts[0].lines), count: doc.numPages, hidden: texts.reduce((n, t) => n + t.hide.length, 0),
    async page(n) {
      const page = await doc.getPage(n), p = raw[n - 1], scale = BIG / ((right - left) * p.w), view = page.getViewport({ scale, offsetX: -left * p.w * scale, offsetY: -top * p.h * scale });
      const c = canvasOf(BIG, (bottom - top) * p.h * scale);
      await page.render({ canvas: c, viewport: view, intent: QUICK }).promise;
      const { hide, ...text } = texts[n - 1];
      cover(c, hide);
      return { picture: await pictures(c), text };
    },
    close: () => void task.destroy(),
  };
}

/** Loads a stored page picture so that it can be changed or cut. */
export async function pageCanvas(src: string) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  // A separate address, because the browser may keep a copy that was loaded without this permission.
  img.src = src.startsWith("http") ? `${src}?edit=1` : src;
  await img.decode();
  const c = canvasOf(img.naturalWidth, img.naturalHeight);
  c.getContext("2d")!.drawImage(img, 0, 0);
  return c;
}
/** Cuts a photo out of a page picture. */
export async function cut(c: HTMLCanvasElement, a: Box) {
  const k = c.width / 1000, x = Math.max(0, a.x * k), y = Math.max(0, a.y * k), w = Math.min(c.width - x, a.w * k), h = Math.min(c.height - y, a.h * k), out = canvasOf(Math.max(1, w), Math.max(1, h));
  out.getContext("2d")!.drawImage(c, x, y, w, h, 0, 0, out.width, out.height);
  return { blob: await pack(out), width: out.width, height: out.height };
}
