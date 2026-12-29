import { say, when, type AdminLang } from "./admin-lang";
import type { Item } from "./admin-stories";
import type { RowProps } from "@/components/admin/StoryRow";

/** Turns a story into one line of a list. */
export function rowOf(lang: AdminLang, s: Item, editor: boolean): RowProps {
  const x = say(lang), n = lang === "hi" ? "name_hi" : "name_en", later = s.status === "published" && new Date(s.publish_at!) > new Date(), live = s.status === "published" && !later;
  return {
    id: s.id, img: s.cover_url ?? (s.youtube_id ? `https://i.ytimg.com/vi/${s.youtube_id}/mqdefault.jpg` : null), pos: s.cover_pos, title: lang === "en" && s.title_en ? s.title_en : s.title_hi,
    about: [s.sections[n], s.places?.[n], when(lang, s.publish_at && s.status === "published" ? s.publish_at : s.updated_at)].filter(Boolean).join(" · "),
    status: live ? { text: x("वेबसाइट पर", "Live"), tone: "go" } : later ? { text: x("समय तय", "Scheduled"), tone: "wait" } : s.status === "review" ? { text: x("जांच बाकी", "To review"), tone: "new" } : { text: x("ड्राफ्ट", "Draft"), tone: "" },
    tags: [...(s.kind === "video" ? [x("वीडियो", "Video")] : []), ...(s.breaking ? [x("ब्रेकिंग", "Breaking")] : []), ...(s.status === "published" && !s.english_checked ? [x("अंग्रेजी बाकी", "English pending")] : [])],
    publish: editor && (later || s.status === "review") ? x("अभी छापें", "Publish now") : undefined, view: live ? { href: `${lang === "en" ? "/en" : ""}/news/${s.id}`, text: x("देखें", "View") } : undefined,
  };
}
