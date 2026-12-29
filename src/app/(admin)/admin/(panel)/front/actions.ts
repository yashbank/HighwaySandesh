"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { editorOrNull } from "@/lib/auth";
import { frontSchema } from "@/lib/front";
import { NEWS_TAG } from "@/lib/news";
import { asUser } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };
const problem = async (allowed: boolean): Promise<Result> => { const x = say(await adminLang()); return { ok: false, error: allowed ? x("सेव नहीं हुआ। फिर कोशिश करें।", "Not saved. Please try again.") : x("यह काम मालिक या संपादक कर सकते हैं।", "Only an owner or editor can do this.") }; };

export async function saveFront(plan: unknown, leads: unknown): Promise<Result> {
  if (!(await editorOrNull())) return problem(false);
  const input = z.object({ plan: frontSchema, leads: z.array(z.number().int().positive()).max(5) }).safeParse({ plan, leads });
  if (!input.success) return problem(true);
  const { error } = await (await asUser()).rpc("save_front", { new_settings: input.data.plan, lead_ids: [...new Set(input.data.leads)] });
  if (error) { console.error("Front page not saved:", error.message); return problem(true); }
  updateTag(NEWS_TAG);
  return { ok: true };
}

export async function saveAlert(_: Result | undefined, form: FormData): Promise<Result> {
  if (!(await editorOrNull())) return problem(false);
  const line = z.string().trim().max(200), input = z.object({ alert_hi: line, alert_en: line }).safeParse({ alert_hi: form.get("hi"), alert_en: form.get("en") });
  if (!input.success) return problem(true);
  const { data, error } = await (await asUser()).from("front_settings").update({ ...input.data, updated_at: new Date().toISOString() }).eq("id", true).select("id");
  if (error || !data.length) return problem(true);
  updateTag(NEWS_TAG);
  return { ok: true };
}
