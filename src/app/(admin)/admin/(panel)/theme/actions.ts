"use server";

import { updateTag } from "next/cache";
import { say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { ownerOrNull } from "@/lib/auth";
import { MAX_LOGO_BYTES, saveImage } from "@/lib/storage";
import { asUser } from "@/lib/supabase/server";
import { THEME_TAG } from "@/lib/theme/live";
import { parseTheme, themeSchema, type Theme } from "@/lib/theme/settings";

type Result = { ok: true } | { ok: false; error: string };

async function start() {
  const x = say(await adminLang()), owner = await ownerOrNull();
  return { x, owner, denied: { ok: false as const, error: x("यह काम सिर्फ मालिक कर सकते हैं।", "Only the owner can do this.") }, failed: { ok: false as const, error: x("सेव नहीं हुआ। फिर कोशिश करें।", "Not saved. Please try again.") } };
}

/** Accepts only a complete, valid look whose own logo files were uploaded here. */
async function checked(input: unknown): Promise<Theme | null> {
  const parsed = themeSchema.safeParse(input);
  if (!parsed.success) return null;
  const { logo } = parsed.data;
  if (logo.kind === "custom") {
    const files = [logo.url, ...(logo.icon ? [logo.icon] : [])];
    const { data, error } = await (await asUser()).from("media").select("url").in("url", files).in("kind", ["logo", "icon"]);
    if (error || new Set(data.map((d) => d.url)).size !== new Set(files).size) return null;
  }
  return parsed.data;
}

export async function saveDraft(input: unknown): Promise<Result> {
  const { owner, denied, failed } = await start();
  if (!owner) return denied;
  const settings = await checked(input);
  if (!settings) return failed;
  const { error } = await (await asUser()).from("theme_draft").upsert({ id: true, settings, updated_by: owner.id, updated_at: new Date().toISOString() });
  return error ? failed : { ok: true };
}

async function publishSettings(settings: Theme, ownerId: string) {
  const db = await asUser();
  const { error } = await db.from("theme_versions").insert({ settings, published_by: ownerId });
  if (error) return false;
  await db.from("theme_draft").upsert({ id: true, settings, updated_by: ownerId, updated_at: new Date().toISOString() });
  updateTag(THEME_TAG);
  return true;
}

export async function publish(input: unknown): Promise<Result> {
  const { owner, denied, failed } = await start();
  if (!owner) return denied;
  const settings = await checked(input);
  return settings && (await publishSettings(settings, owner.id)) ? { ok: true } : failed;
}

/** Puts an earlier look back by publishing it again, so nothing in the history is lost. */
export async function restore(versionId: number): Promise<Result & { settings?: Theme }> {
  const { owner, denied, failed } = await start();
  if (!owner) return denied;
  if (!Number.isInteger(versionId)) return failed;
  const { data } = await (await asUser()).from("theme_versions").select("settings").eq("id", versionId).maybeSingle();
  if (!data) return failed;
  const settings = parseTheme(data.settings);
  return (await publishSettings(settings, owner.id)) ? { ok: true, settings } : failed;
}

export async function uploadLogo(form: FormData): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const { x, owner, denied } = await start();
  if (!owner) return denied;
  const file = form.get("file"), kind = form.get("kind") === "icon" ? "icon" : "logo";
  const width = Math.round(Number(form.get("width"))) || null, height = Math.round(Number(form.get("height"))) || null;
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: x("फाइल चुनें।", "Choose a file.") };
  if (file.size > MAX_LOGO_BYTES) return { ok: false, error: x("फाइल 1 MB से छोटी रखें।", "Keep the file under 1 MB.") };
  try {
    const saved = await saveImage(kind, new Uint8Array(await file.arrayBuffer()));
    if (!saved) return { ok: false, error: x("PNG, JPG या WebP फाइल चुनें।", "Choose a PNG, JPG or WebP file.") };
    const { error } = await (await asUser()).from("media").insert({ url: saved.url, kind, content_type: saved.type, bytes: file.size, width, height, created_by: owner.id });
    if (error) throw error;
    return { ok: true, url: saved.url };
  } catch (e) {
    console.error("Logo upload failed", e);
    return { ok: false, error: x("फाइल अपलोड नहीं हुई। फिर कोशिश करें।", "The file did not upload. Please try again.") };
  }
}
