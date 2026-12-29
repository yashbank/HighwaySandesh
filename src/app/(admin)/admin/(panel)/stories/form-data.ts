import "server-only";
import type { StoryInput } from "./actions";
import type { AdminLang } from "@/lib/admin-lang";
import { asUser } from "@/lib/supabase/server";

export const EMPTY: StoryInput = {
  id: null, seen: null, kind: "story", section_id: "rajasthan", place_id: null, status: "draft", when: "now", at: "", breaking: false, title_hi: "", summary_hi: "", body_hi: "", title_en: "", summary_en: "", body_en: "", english_checked: false,
  cover_url: null, cover_pos: "50% 40%", cover_alt_hi: "", cover_alt_en: "", gallery: [], figure_hi: "", figure_en: "", figure_note_hi: "", figure_note_en: "", youtube: "",
};

export async function choices(lang: AdminLang) {
  const db = await asUser(), n = lang === "hi" ? "name_hi" : "name_en";
  const [sections, places] = await Promise.all([db.from("sections").select("id, name_hi, name_en").order("sort"), db.from("places").select("id, name_hi, name_en").order("sort").order("name_en")]);
  if (sections.error || places.error) throw new Error("Could not read sections and places");
  return { sections: sections.data.map((s) => ({ id: s.id as string, name: s[n] as string })), places: places.data.map((s) => ({ id: s.id as string, name: s[n] as string })) };
}
