import "server-only";
import { del, put } from "@vercel/blob";

export const MAX_LOGO_BYTES = 1_000_000;
export const MAX_PHOTO_BYTES = 1_800_000;
/** The space planned for this client. Nothing stops at this size; it is a warning line. */
export const PLANNED_BYTES = 10 * 1024 ** 3;

const SIGNATURES: [type: string, ext: string, test: (b: Uint8Array) => boolean][] = [
  ["image/png", "png", (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47],
  ["image/jpeg", "jpg", (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ["image/webp", "webp", (b) => String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP"],
];

/** Finds the real type from the file's first bytes. The name and the browser's claim are ignored. */
export const imageType = (bytes: Uint8Array) => {
  const hit = SIGNATURES.find(([, , test]) => bytes.length > 12 && test(bytes));
  return hit ? { type: hit[0], ext: hit[1] } : null;
};

export async function saveImage(folder: "logo" | "icon" | "photo" | "epaper", bytes: Uint8Array) {
  const kind = imageType(bytes);
  if (!kind) return null;
  const blob = await put(`${folder}/file.${kind.ext}`, Buffer.from(bytes), {
    access: "public", addRandomSuffix: true, contentType: kind.type, cacheControlMaxAge: 31_536_000,
  });
  return { url: blob.url, type: kind.type };
}

export const removeFiles = (urls: string[]) => del(urls);
