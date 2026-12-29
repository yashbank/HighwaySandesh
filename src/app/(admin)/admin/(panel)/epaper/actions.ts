"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { editorOrNull } from "@/lib/auth";
import { fromIndia } from "@/lib/india-time";
import type { PaperPage } from "@/lib/issues";
import { NEWS_TAG } from "@/lib/news-tag";
import type { Box, Line } from "@/lib/pdf/page-text";
import { imageType, MAX_PHOTO_BYTES, removeFiles, saveImage } from "@/lib/storage";
import { asSystem, asUser } from "@/lib/supabase/server";

type Fail = { ok: false; error: string; same?: boolean };
type Db = Awaited<ReturnType<typeof asUser>>;

const num = z.number().min(-200).max(20_000), box = z.object({ x: num, y: num, w: num, h: num });
const line = box.extend({ s: num, t: z.string().max(2000), b: z.number().int().min(0).max(2000) });
const page = z.object({ src: z.url().max(600), small: z.url().max(600), w: z.number().int().min(100).max(6000), h: z.number().int().min(100).max(12_000) });
const day = z.iso.date(), volume = z.number().int().min(1).max(300).nullable(), number = z.string().trim().max(24);
const text = z.object({ lines: z.array(line).max(3000), photos: z.array(box).max(300) });

async function start() {
  const x = say(await adminLang());
  return { x, failed: { ok: false as const, error: x("सेव नहीं हुआ। फिर कोशिश करें।", "Not saved. Please try again.") }, denied: { ok: false as const, error: x("यह काम मालिक या संपादक कर सकते हैं।", "Only an owner or editor can do this.") } };
}
const editions = async (db: Db, on: string) => (await db.from("issues").select("id, edition, volume, number").eq("day", on)).data ?? [];

/** Asked before a long upload: is this paper already here? */
export async function isAdded(on: string, vol: number | null, no: string): Promise<boolean> {
  if (!(await editorOrNull()) || !day.safeParse(on).success) return false;
  return (await editions(await asUser(), on)).some((i) => i.volume === vol && i.number === no);
}

export async function uploadPage(form: FormData): Promise<{ ok: true; url: string } | Fail> {
  const { x, denied } = await start(), staff = await editorOrNull();
  if (!staff) return denied;
  const file = form.get("file"), size = (k: string) => Math.min(20_000, Math.max(0, Math.round(Number(form.get(k))))) || null;
  const error = x("पन्ना अपलोड नहीं हुआ। फिर कोशिश करें।", "The page did not upload. Please try again.");
  if (!(file instanceof File) || !file.size || file.size > MAX_PHOTO_BYTES) return { ok: false, error };
  try {
    const bytes = new Uint8Array(await file.arrayBuffer()), saved = imageType(bytes) && (await saveImage("epaper", bytes));
    if (!saved) return { ok: false, error };
    const r = await (await asUser()).from("media").insert({ url: saved.url, kind: "epaper", content_type: saved.type, bytes: file.size, width: size("width"), height: size("height"), created_by: staff.id });
    if (r.error) throw r.error;
    return { ok: true, url: saved.url };
  } catch (e) { console.error("Page upload failed", e); return { ok: false, error }; }
}

/** Page pictures must be files that were uploaded here. */
const uploaded = async (db: Db, pages: PaperPage[]) => {
  const urls = [...new Set(pages.flatMap((p) => [p.src, p.small]))], { data } = await db.from("media").select("url").in("url", urls).eq("kind", "epaper");
  return new Set(data?.map((d) => d.url)).size === urls.length;
};

const fresh = z.object({ day, volume, number, pages: z.array(page).min(1).max(60), texts: z.array(text).max(60) });
export async function addIssue(input: { day: string; volume: number | null; number: string; pages: PaperPage[]; texts: { lines: Line[]; photos: Box[] }[] }): Promise<{ ok: true; id: number } | Fail> {
  const { x, failed, denied } = await start(), staff = await editorOrNull(), v = fresh.safeParse(input);
  if (!staff) return denied;
  if (!v.success) { console.error("Issue refused", v.error.issues.slice(0, 3)); return failed; }
  const db = await asUser(), { texts, ...issue } = v.data, there = await editions(db, issue.day);
  if (!(await uploaded(db, issue.pages))) return failed;
  const edition = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((n) => !there.some((i) => i.edition === n));
  if (!edition) return { ok: false, error: x("इस तारीख पर और अंक नहीं जुड़ सकता।", "No more issues can be added for this date.") };
  const { data, error } = await db.from("issues").insert({ ...issue, edition, created_by: staff.id }).select("id").single();
  if (error) { console.error("Issue not saved:", error.message); return failed; }
  const rows = texts.map((t, i) => ({ issue_id: data.id, page: i + 1, ...t }));
  if (rows.length) { const r = await db.from("issue_pages").insert(rows); if (r.error) console.error("Page text not saved:", r.error.message); }
  revalidatePath("/admin/epaper");
  return { ok: true, id: data.id };
}

const change = z.object({ id: z.number().int().positive(), day, volume, number, status: z.enum(["draft", "published"]), when: z.enum(["now", "later"]), at: z.string().max(16) });
export type IssueInput = z.input<typeof change>;
export async function saveIssue(input: IssueInput): Promise<{ ok: true; status: string; at: string | null } | Fail> {
  const { x, failed, denied } = await start(), v = change.safeParse(input);
  if (!(await editorOrNull())) return denied;
  if (!v.success) return v.error.issues.some((i) => i.path[0] === "day") ? { ok: false, error: x("अखबार की तारीख चुनें।", "Choose the date of the paper.") } : failed;
  const db = await asUser(), { id, when, at, ...row } = v.data, old = (await db.from("issues").select("day, edition, status, publish_at").eq("id", id).maybeSingle()).data;
  if (!old) return failed;
  let publish_at: string | null = null;
  if (when === "later" && (row.status === "published" || at)) {
    const time = fromIndia(at);
    if (!time) return { ok: false, error: x("तारीख और समय चुनें।", "Choose a date and time.") };
    publish_at = time.toISOString();
  } else if (row.status === "published") publish_at = old.status === "published" && new Date(old.publish_at) <= new Date() ? old.publish_at : new Date().toISOString();
  const there = row.day === old.day ? [] : await editions(db, row.day), edition = row.day === old.day ? old.edition : [1, 2, 3, 4, 5, 6, 7, 8, 9].find((n) => !there.some((i) => i.edition === n));
  if (!edition) return failed;
  const { data, error } = await db.from("issues").update({ ...row, edition, publish_at }).eq("id", id).select("status, publish_at").maybeSingle();
  if (error || !data) return failed;
  updateTag(NEWS_TAG);
  return { ok: true, status: data.status, at: data.publish_at };
}

const clean = async (db: Db, urls: string[]) => {
  const gone = await db.from("media").delete().in("url", urls).eq("kind", "epaper").select("id, url, kind, content_type, bytes, width, height, created_by, created_at");
  if (gone.error || !gone.data.length) return;
  try { await removeFiles(gone.data.map((m) => m.url)); } catch (e) { console.error("Page pictures not removed", e); await asSystem()?.from("media").insert(gone.data); }
};

/** Puts a changed picture in place of a page, and forgets the text under the areas that were covered. */
export async function changePage(id: number, n: number, next: PaperPage, hidden: Box[]): Promise<{ ok: true } | Fail> {
  const { failed, denied } = await start(), v = z.tuple([z.number().int().positive(), z.number().int().min(1).max(60), page, z.array(box).max(40)]).safeParse([id, n, next, hidden]);
  if (!(await editorOrNull())) return denied;
  if (!v.success) return failed;
  const db = await asUser(), { data: issue } = await db.from("issues").select("pages, updated_at").eq("id", id).maybeSingle(), pages = issue?.pages as PaperPage[] | undefined, old = pages?.[n - 1];
  if (!issue || !pages || !old || !(await uploaded(db, [v.data[2]]))) return failed;
  const r = await db.from("issues").update({ pages: pages.map((p, i) => (i === n - 1 ? v.data[2] : p)) }).eq("id", id).eq("updated_at", issue.updated_at).select("id");
  if (r.error || !r.data.length) return failed;
  const { data: t } = await db.from("issue_pages").select("lines, photos").eq("issue_id", id).eq("page", n).maybeSingle();
  if (t) {
    const hit = (b: Box) => v.data[3].some((a) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h * 0.7 && a.y + a.h > b.y + b.h * 0.3);
    await db.from("issue_pages").update({ lines: (t.lines as Line[]).filter((l) => !hit(l)), photos: t.photos }).eq("issue_id", id).eq("page", n);
  }
  await clean(db, [old.src, old.small]);
  updateTag(NEWS_TAG);
  return { ok: true };
}

export async function removeIssue(id: number): Promise<{ ok: true } | Fail> {
  const { failed, denied } = await start();
  if (!(await editorOrNull())) return denied;
  if (!Number.isSafeInteger(id)) return failed;
  const db = await asUser(), { data, error } = await db.from("issues").delete().eq("id", id).select("pages").maybeSingle();
  if (error || !data) return failed;
  await clean(db, (data.pages as PaperPage[]).flatMap((p) => [p.src, p.small]));
  updateTag(NEWS_TAG);
  return { ok: true };
}
