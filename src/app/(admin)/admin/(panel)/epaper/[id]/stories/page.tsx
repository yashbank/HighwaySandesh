import { notFound } from "next/navigation";
import { PaperStories } from "@/components/admin/PaperStories";
import { say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { canPublish, requireStaff } from "@/lib/auth";
import type { PaperPage } from "@/lib/issues";
import type { Box, Line } from "@/lib/pdf/page-text";
import { asUser } from "@/lib/supabase/server";
import { choices } from "../../../stories/form-data";

export default async function IssueStories({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff(), lang = await adminLang(), id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) notFound();
  const db = await asUser(), [issue, texts, made, hindi, options] = await Promise.all([
    db.from("issues").select("id, day, pages").eq("id", id).maybeSingle(), db.from("issue_pages").select("page, lines, photos").eq("issue_id", id).order("page"),
    db.from("stories").select("id, title_hi, status, issue_page").eq("issue_id", id).order("id"), db.from("places").select("id, name_hi"), choices(lang),
  ]);
  if (issue.error || texts.error || made.error || hindi.error) throw new Error("Could not read the issue");
  if (!issue.data) notFound();
  return <><h1>{say(lang)("अखबार से खबरें बनाएं", "Make stories from the paper")}</h1><PaperStories lang={lang} id={id} day={issue.data.day} pages={issue.data.pages as PaperPage[]} texts={texts.data as { page: number; lines: Line[]; photos: Box[] }[]} made={made.data} names={hindi.data} {...options} editor={canPublish(staff)} /></>;
}
