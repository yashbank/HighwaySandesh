"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { canPublish, editorOrNull, staffOrNull } from "@/lib/auth";
import { fromIndia } from "@/lib/india-time";
import { NEWS_TAG } from "@/lib/news";
import { imageType, MAX_PHOTO_BYTES, saveImage } from "@/lib/storage";
import { asUser } from "@/lib/supabase/server";
import { youtubeId } from "@/lib/youtube";

type Fail = { ok: false; error: string };
export type Saved = { ok: true; id: number; seen: string; status: string; at: string | null } | Fail;

const text = (max: number) => z.string().trim().max(max);
const link = z.string().max(600).regex(/^(\/[a-z]|https:\/\/)[^\s"<>]*$/);
const schema = z.object({
  id: z.number().int().positive().nullable(), seen: z.string().max(40).nullable(),
  kind: z.enum(["story", "video"]), section_id: z.string().max(42), place_id: z.string().max(42).nullable(),
  status: z.enum(["draft", "review", "published"]), when: z.enum(["now", "later"]), at: z.string().max(16), breaking: z.boolean(),
  title_hi: text(300).min(1), summary_hi: text(600), body_hi: text(60_000), title_en: text(300), summary_en: text(600), body_en: text(60_000), english_checked: z.boolean(),
  cover_url: link.nullable(), cover_pos: z.string().regex(/^\d{1,3}% \d{1,3}%$/), cover_alt_hi: text(300), cover_alt_en: text(300), gallery: z.array(link).max(12),
  figure_hi: text(24), figure_en: text(24), figure_note_hi: text(200), figure_note_en: text(200), youtube: text(300),
  // Set only when a new story is made from a page of the e-paper.
  issue_id: z.number().int().positive().nullish(), issue_page: z.number().int().min(1).max(60).nullish(),
});
export type StoryInput = z.input<typeof schema>;

async function start() {
  const x = say(await adminLang());
  return { x, failed: { ok: false as const, error: x("सेव नहीं हुआ। फिर कोशिश करें।", "Not saved. Please try again.") }, denied: { ok: false as const, error: x("आपको इसकी अनुमति नहीं है।", "You are not allowed to do this.") } };
}

export async function saveStory(input: StoryInput): Promise<Saved> {
  const { x, failed, denied } = await start(), staff = await staffOrNull();
  if (!staff) return denied;
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues.some((i) => i.path[0] === "title_hi") ? x("हिंदी हेडलाइन लिखें।", "Write the Hindi headline.") : failed.error };
  const { id, seen, when, at, youtube, issue_id, issue_page, ...story } = parsed.data, editor = canPublish(staff);
  if (!editor) { if (story.status === "published") return denied; story.breaking = false; story.english_checked = false; }
  if (!story.title_en) story.english_checked = false;
  const video = story.kind === "video" ? youtubeId(youtube) : null;
  if (story.kind === "video" && !video) return { ok: false, error: x("YouTube का सही लिंक डालें।", "Enter a valid YouTube link.") };

  const db = await asUser();
  const old = id ? await db.from("stories").select("status, publish_at, cover_url, gallery").eq("id", id).maybeSingle() : null;
  if (id && (old?.error || !old?.data)) return { ok: false, error: x("यह खबर नहीं मिली। शायद हटा दी गई है।", "This story was not found. It may have been removed.") };

  // New photos must be ones uploaded here.
  const before = new Set([old?.data?.cover_url, ...(old?.data?.gallery ?? [])]), added = [...new Set([story.cover_url, ...story.gallery])].filter((u): u is string => !!u && !before.has(u));
  if (added.length) {
    const { data } = await db.from("media").select("url").in("url", added).eq("kind", "photo");
    if (new Set(data?.map((d) => d.url)).size !== added.length) return failed;
  }

  let publish_at: string | null = null;
  if (story.status === "published") {
    const live = old?.data?.status === "published" && old.data.publish_at && new Date(old.data.publish_at) <= new Date();
    if (when === "later") {
      const time = fromIndia(at);
      if (!time) return { ok: false, error: x("तारीख और समय चुनें।", "Choose a date and time.") };
      publish_at = time.toISOString();
    } else publish_at = live ? old!.data!.publish_at : new Date().toISOString();
  } else if (when === "later") publish_at = fromIndia(at)?.toISOString() ?? null; // A draft remembers the time that was chosen for it.
  const row = { ...story, publish_at, youtube_id: video };
  const query = id ? db.from("stories").update(row).eq("id", id).eq("updated_at", seen ?? "") : db.from("stories").insert({ ...row, created_by: staff.id, ...(issue_id ? { origin: "pdf", issue_id, issue_page } : {}) });
  const { data, error } = await query.select("id, updated_at, status, publish_at").maybeSingle();
  if (error) { console.error("Story not saved:", error.message); return error.code === "42501" ? denied : failed; }
  if (!data) return { ok: false, error: x("इस बीच किसी और ने यह खबर बदल दी है। अपना लेख कॉपी करें, पेज दोबारा खोलें और फिर बदलें।", "Someone else changed this story meanwhile. Copy your text, open the page again, then make your change.") };
  updateTag(NEWS_TAG);
  return { ok: true, id: data.id, seen: data.updated_at, status: data.status, at: data.publish_at };
}

export async function publishNow(id: number): Promise<{ ok: true } | Fail> {
  const { failed, denied } = await start();
  if (!(await editorOrNull())) return denied;
  if (!Number.isSafeInteger(id)) return failed;
  const { data, error } = await (await asUser()).from("stories").update({ status: "published", publish_at: new Date().toISOString() }).eq("id", id).select("id");
  if (error || !data.length) return failed;
  updateTag(NEWS_TAG);
  return { ok: true };
}

export async function removeStory(id: number): Promise<{ ok: true } | Fail> {
  const { failed, denied } = await start();
  if (!(await staffOrNull())) return denied;
  if (!Number.isSafeInteger(id)) return failed;
  const { data, error } = await (await asUser()).from("stories").delete().eq("id", id).select("id");
  if (error) return failed;
  if (!data.length) return denied;
  updateTag(NEWS_TAG);
  return { ok: true };
}

export async function uploadPhoto(form: FormData): Promise<{ ok: true; url: string; bytes: number } | Fail> {
  const { x, denied } = await start(), staff = await staffOrNull();
  if (!staff) return denied;
  const file = form.get("file"), size = (k: string) => Math.min(20_000, Math.max(0, Math.round(Number(form.get(k))))) || null;
  if (!(file instanceof File) || !file.size || file.size > MAX_PHOTO_BYTES) return { ok: false, error: x("यह फोटो बहुत बड़ी है। दूसरी चुनें।", "This photo is too large. Choose another.") };
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const saved = imageType(bytes) && (await saveImage("photo", bytes));
    if (!saved) return { ok: false, error: x("PNG, JPG या WebP फोटो चुनें।", "Choose a PNG, JPG or WebP photo.") };
    const { error } = await (await asUser()).from("media").insert({ url: saved.url, kind: "photo", content_type: saved.type, bytes: file.size, width: size("width"), height: size("height"), created_by: staff.id });
    if (error) throw error;
    return { ok: true, url: saved.url, bytes: file.size };
  } catch (e) {
    console.error("Photo upload failed", e);
    return { ok: false, error: x("फोटो अपलोड नहीं हुई। फिर कोशिश करें।", "The photo did not upload. Please try again.") };
  }
}

export async function addPlace(hi: string, en: string): Promise<{ ok: true; id: string; name: string } | Fail> {
  const lang = await adminLang(), { x, failed, denied } = await start();
  if (!(await editorOrNull())) return denied;
  const names = z.tuple([text(60).min(1), z.string().trim().regex(/^[A-Za-z][A-Za-z .'-]{1,40}$/)]).safeParse([hi, en]);
  if (!names.success) return { ok: false, error: x("शहर का नाम हिंदी और अंग्रेजी, दोनों में लिखें।", "Write the city name in both Hindi and English.") };
  const [name_hi, name_en] = names.data, id = name_en.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
  const { error } = await (await asUser()).from("places").insert({ id, name_hi, name_en, sort: 100 });
  if (error) return error.code === "23505" ? { ok: false, error: x("यह शहर पहले से जुड़ा है।", "This city is already added.") } : failed;
  updateTag(NEWS_TAG);
  return { ok: true, id, name: lang === "hi" ? name_hi : name_en };
}
