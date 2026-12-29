import { connected } from "@/lib/env";
import { asReader } from "@/lib/supabase/server";

/** Adds one read to a story. Nothing about the reader is stored. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, story = Number(id), from = request.headers.get("sec-fetch-site");
  if (!connected || !Number.isSafeInteger(story) || story < 1 || (from && from !== "same-origin")) return new Response(null, { status: 400 });
  const { error } = await asReader().rpc("count_view", { story });
  if (error) console.error("Read count failed:", error.message);
  return new Response(null, { status: 204 });
}
