import { connected } from "@/lib/env";
import { asReader } from "@/lib/supabase/server";

// Vercel calls this once a day (see vercel.json). A small read keeps the free
// database awake. It changes nothing and returns nothing private.
export async function GET(request: Request) {
  if (!request.headers.get("user-agent")?.startsWith("vercel-cron/")) return new Response("Not allowed", { status: 403 });
  if (!connected) return Response.json({ ok: false }, { status: 503 });
  const { error } = await asReader().from("theme_versions").select("id").limit(1);
  if (error) console.error("Daily check failed:", error.message);
  return Response.json({ ok: !error }, { status: error ? 500 : 200 });
}
