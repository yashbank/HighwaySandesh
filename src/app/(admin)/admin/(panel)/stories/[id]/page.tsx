import { notFound } from "next/navigation";
import { StoryForm } from "@/components/admin/StoryForm";
import { say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { canPublish, requireStaff } from "@/lib/auth";
import { toIndia } from "@/lib/india-time";
import { asUser } from "@/lib/supabase/server";
import { choices, EMPTY } from "../form-data";

export default async function EditStory({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> }) {
  const staff = await requireStaff(), lang = await adminLang(), x = say(lang), id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) notFound();
  const { data: s, error } = await (await asUser()).from("stories").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error("Could not read the story: " + error.message);
  if (!s) notFound();
  const editor = canPublish(staff);
  if (!editor && (s.created_by !== staff.id || s.status === "published")) return <div className="stack"><h1>{s.title_hi}</h1><p>{x("यह खबर सिर्फ संपादक बदल सकते हैं।", "Only an editor can change this story.")}</p></div>;
  const later = s.status !== "published" ? !!s.publish_at : new Date(s.publish_at) > new Date();
  const paper = s.issue_id ? { id: s.issue_id as number, page: s.issue_page as number | null } : undefined;
  const known = Object.fromEntries(Object.keys(EMPTY).filter((k) => k in s).map((k) => [k, s[k]]));
  return <><h1>{x("खबर बदलें", "Edit story")}</h1><StoryForm key={s.id} paper={paper} done={(await searchParams).done === "1"} lang={lang} initial={{ ...EMPTY, ...known, seen: s.updated_at, youtube: s.youtube_id ? `https://youtu.be/${s.youtube_id}` : "", when: later ? "later" : "now", at: s.publish_at ? toIndia(s.publish_at) : "" }} state={{ status: s.status, at: s.publish_at }} {...await choices(lang)} editor={editor} /></>;
}
