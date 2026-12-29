import { StoryForm } from "@/components/admin/StoryForm";
import { say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { canPublish, requireStaff } from "@/lib/auth";
import { choices, EMPTY } from "../form-data";

export default async function NewStory({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const staff = await requireStaff(), lang = await adminLang(), kind = (await searchParams).kind === "video" ? "video" : "story";
  return <><h1>{say(lang)("नई खबर या वीडियो", "New story or video")}</h1><StoryForm key={kind} lang={lang} initial={{ ...EMPTY, kind }} state={{ status: "draft", at: null }} {...await choices(lang)} editor={canPublish(staff)} /></>;
}
