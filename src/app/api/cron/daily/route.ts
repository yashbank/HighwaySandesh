import { connected } from "@/lib/env";
import { asReader } from "@/lib/supabase/server";

// Runs once a day (see vercel.json). A small read keeps the free database awake.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Not allowed", { status: 401 });
  if (!connected) return Response.json({ ok: false, reason: "database not connected" }, { status: 503 });
  const { error } = await asReader().from("theme_versions").select("id").limit(1);
  return Response.json({ ok: !error }, { status: error ? 500 : 200 });
}
