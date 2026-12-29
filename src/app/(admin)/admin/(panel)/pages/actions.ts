"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { ownerOrNull } from "@/lib/auth";
import { NEWS_TAG } from "@/lib/news";
import { asUser } from "@/lib/supabase/server";

export type PageState = { done?: string; error?: string } | undefined;

export async function savePage(_: PageState, form: FormData): Promise<PageState> {
  const x = say(await adminLang()), owner = await ownerOrNull();
  if (!owner) return { error: x("यह काम सिर्फ मालिक कर सकते हैं।", "Only the owner can do this.") };
  const title = z.string().trim().min(1).max(80), body = z.string().trim().max(40_000);
  const input = z.object({ id: z.string().regex(/^[a-z]{3,20}$/), title_hi: title, title_en: title, body_hi: body, body_en: body }).safeParse(Object.fromEntries(form));
  if (!input.success) return { error: x("दोनों भाषाओं में शीर्षक लिखें।", "Write the title in both languages.") };
  const { id, ...page } = input.data;
  const { data, error } = await (await asUser()).from("pages").update({ ...page, sample: form.get("final") !== "yes", updated_by: owner.id, updated_at: new Date().toISOString() }).eq("id", id).select("id");
  if (error || !data.length) return { error: x("सेव नहीं हुआ। फिर कोशिश करें।", "Not saved. Please try again.") };
  updateTag(NEWS_TAG);
  return { done: x("सेव हो गया", "Saved") };
}
