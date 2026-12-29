import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connected } from "../env";
import { asReader } from "../supabase/server";
import { DEFAULT_THEME, parseTheme } from "./settings";

export const THEME_TAG = "theme";

/** The published look. Cached until an owner publishes a new one. */
export async function liveTheme() {
  "use cache";
  cacheTag(THEME_TAG);
  // Rechecked daily. A long expiry keeps the site up even if the database is down.
  cacheLife({ stale: 300, revalidate: 86_400, expire: 31_536_000 });
  if (!connected) return DEFAULT_THEME;
  const { data, error } = await asReader().from("theme_versions").select("settings").order("id", { ascending: false }).limit(1).maybeSingle();
  if (error) {
    // While building, a sleeping database must not stop a release. On the live
    // site we throw instead, so the page already in the cache stays up.
    if (process.env.NEXT_PHASE === "phase-production-build") {
      cacheLife("minutes");
      return DEFAULT_THEME;
    }
    throw new Error("Could not read the theme: " + error.message);
  }
  return data ? parseTheme(data.settings) : DEFAULT_THEME;
}
