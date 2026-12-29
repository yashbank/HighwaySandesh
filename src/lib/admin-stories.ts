import "server-only";
import { asUser } from "./supabase/server";

export const VIEWS = ["all", "review", "scheduled", "live", "draft", "english"] as const;
export type View = (typeof VIEWS)[number];
export const PER_PAGE = 25;
export type Item = { id: number; kind: string; status: string; publish_at: string | null; updated_at: string; title_hi: string; title_en: string; english_checked: boolean; breaking: boolean; cover_url: string | null; cover_pos: string; youtube_id: string | null; created_by: string | null; sections: { name_hi: string; name_en: string }; places: { name_hi: string; name_en: string } | null };

type Client = Awaited<ReturnType<typeof asUser>>;
const select = (db: Client, columns: string, options?: { count: "exact"; head?: boolean }) => db.from("stories").select(columns, options);
type Query = ReturnType<typeof select>;
const only = (query: Query, view: View) => {
  const now = new Date().toISOString();
  if (view === "review" || view === "draft") return query.eq("status", view);
  if (view === "scheduled") return query.eq("status", "published").gt("publish_at", now);
  if (view === "live") return query.eq("status", "published").lte("publish_at", now);
  if (view === "english") return query.eq("status", "published").eq("english_checked", false);
  return query;
};

export async function countStories(view: View) {
  const { count, error } = await only(select(await asUser(), "id", { count: "exact", head: true }), view);
  if (error) throw new Error("Could not count stories: " + error.message);
  return count ?? 0;
}

export async function findStories(view: View, words = "", page = 1, size = PER_PAGE): Promise<{ items: Item[]; more: boolean }> {
  let query = only(select(await asUser(), "id, kind, status, publish_at, updated_at, title_hi, title_en, english_checked, breaking, cover_url, cover_pos, youtube_id, created_by, sections(name_hi, name_en), places(name_hi, name_en)"), view);
  for (const w of words.normalize("NFD").replace(/\u093C/g, "").toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6)) query = query.ilike("search_text", `%${w.replace(/[\\%_*]/g, "\\$&")}%`);
  query = view === "scheduled" ? query.order("publish_at") : view === "live" ? query.order("publish_at", { ascending: false }) : query.order("updated_at", { ascending: false });
  const { data, error } = await query.order("id", { ascending: false }).range((page - 1) * size, page * size);
  if (error) throw new Error("Could not read stories: " + error.message);
  const rows = data as unknown as Item[];
  return { items: rows.slice(0, size), more: rows.length > size };
}
