import { notFound } from "next/navigation";
import { PaperEditor } from "@/components/admin/PaperEditor";
import { say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { requireStaff } from "@/lib/auth";
import { toIndia } from "@/lib/india-time";
import { issueSlug, type PaperPage } from "@/lib/issues";
import { asUser } from "@/lib/supabase/server";

export default async function EditIssue({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff({ editor: true });
  const lang = await adminLang(), id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) notFound();
  const { data: i, error } = await (await asUser()).from("issues").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error("Could not read the issue: " + error.message);
  if (!i) notFound();
  const later = i.status === "published" && new Date(i.publish_at) > new Date();
  return <><h1>{say(lang)("अंक", "Issue")}</h1><PaperEditor key={i.updated_at} lang={lang} pages={i.pages as PaperPage[]} slug={issueSlug(i)} state={{ status: i.status, at: i.publish_at }} initial={{ id, day: i.day, volume: i.volume, number: i.number, status: i.status, when: later ? "later" : "now", at: i.publish_at ? toIndia(i.publish_at) : `${i.day}T06:00` }} /></>;
}
