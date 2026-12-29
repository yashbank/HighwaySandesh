import type { Box, Piece } from "./page-text";

// Reads the loose text and the places of the pictures from one PDF page.
// All places are in the PDF's own units, counted from the top left.

type Matrix = number[];
type Item = { str?: string; fontName: string; transform: number[]; width: number };
type PdfPage = {
  getViewport(o: { scale: number }): { width: number; height: number; transform: number[] };
  getOperatorList(): Promise<{ fnArray: number[]; argsArray: unknown[] }>;
  getTextContent(o: { disableNormalization: boolean }): Promise<{ items: unknown[] }>;
  commonObjs: { get(id: string): { name?: string; bold?: boolean } };
};
const mul = (a: Matrix, b: Matrix) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const cornersOf = (m: Matrix): Box => { const xs = [m[4], m[4] + m[0], m[4] + m[2], m[4] + m[0] + m[2]], ys = [m[5], m[5] + m[1], m[5] + m[3], m[5] + m[1] + m[3]], x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; };

/** Joins strips of one picture, and drops pictures printed twice. */
function whole(list: Box[]): Box[] {
  const out: Box[] = [];
  for (const b of list) {
    const same = out.find((o) => Math.abs(o.x - b.x) < 2 && Math.abs(o.w - b.w) < 2 && b.y < o.y + o.h + 2 && b.y + b.h > o.y - 2);
    if (same) { const end = Math.max(same.y + same.h, b.y + b.h); same.y = Math.min(same.y, b.y); same.h = end - same.y; } else out.push({ ...b });
  }
  return out;
}

export async function readPage(page: PdfPage, OPS: Record<string, number>): Promise<{ w: number; h: number; pieces: Piece[]; photos: Box[] }> {
  const view = page.getViewport({ scale: 1 }), ops = await page.getOperatorList(), text = await page.getTextContent({ disableNormalization: true });
  const photos: Box[] = [], kept: Matrix[] = [];
  let m: Matrix = view.transform;
  ops.fnArray.forEach((f, i) => {
    const a = ops.argsArray[i] as unknown[];
    if (f === OPS.save) kept.push(m);
    else if (f === OPS.restore || f === OPS.paintFormXObjectEnd) m = kept.pop() ?? m;
    else if (f === OPS.transform) m = mul(m, a as unknown as Matrix);
    else if (f === OPS.paintFormXObjectBegin) { kept.push(m); if (a[0]) m = mul(m, a[0] as Matrix); }
    else if (f === OPS.paintImageXObject || f === OPS.paintInlineImageXObject) photos.push(cornersOf(m));
  });
  const fonts = new Map<string, { name: string; bold: boolean }>();
  const font = (id: string) => {
    if (!fonts.has(id)) { let name = id, bold = false; try { const f = page.commonObjs.get(id); name = f.name ?? id; bold = !!f.bold || /bold/i.test(name); } catch { /* A font that is never drawn. */ } fonts.set(id, { name, bold }); }
    return fonts.get(id)!;
  };
  const pieces = (text.items as Item[]).filter((i) => i.str !== undefined).map((i) => {
    const t = mul(view.transform, i.transform), f = font(i.fontName);
    return { text: i.str!, font: f.name, bold: f.bold, x: t[4], y: t[5], w: i.width, size: Math.hypot(t[2], t[3]) };
  });
  return { w: view.width, h: view.height, pieces, photos: whole(photos) };
}
