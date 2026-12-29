import type { NextRequest } from "next/server";
import { listStories, topics } from "@/lib/news";
import { isLang } from "@/lib/site-text";

/** Older stories for the "more stories" button. Public, like the pages. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams, lang = q.get("lang"), at = q.get("at") ?? "", id = Number(q.get("id"));
  const section = q.get("section") ?? undefined, place = q.get("place") ?? undefined, kind = q.get("kind") === "video" ? "video" as const : undefined;
  const known = await topics("hi");
  const ok = isLang(lang) && /^\d{4}-\d\d-\d\dT[\d:.]{8,15}([+-]\d\d:\d\d|Z)$/.test(at) && Number.isSafeInteger(id) && id > 0
    && (section || place || kind) && (!section || known.sections.some((s) => s.id === section)) && (!place || known.places.some((p) => p.id === place));
  if (!ok) return Response.json({ error: "Bad request" }, { status: 400 });
  return Response.json(await listStories(lang, { section, place, kind }, { at, id }), { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=600" } });
}
