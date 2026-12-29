"use server";

import { revalidatePath } from "next/cache";
import { say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { editorOrNull } from "@/lib/auth";
import { removeFiles } from "@/lib/storage";
import { asSystem, asUser } from "@/lib/supabase/server";

export type ClearState = { done?: string; error?: string } | undefined;

/** Removes photos that no story uses. The database refuses any photo that is still in use. */
export async function clearUnused(): Promise<ClearState> {
  const x = say(await adminLang()), error = x("जगह खाली नहीं हुई। फिर कोशिश करें।", "Space was not freed. Please try again.");
  if (!(await editorOrNull())) return { error: x("यह काम मालिक या संपादक कर सकते हैं।", "Only an owner or editor can do this.") };
  const db = await asUser(), list = await db.rpc("unused_photos");
  if (list.error) return { error };
  const ids = (list.data as { id: string }[]).map((p) => p.id);
  if (!ids.length) return { done: x("हटाने के लिए कुछ नहीं है।", "There is nothing to remove.") };
  const gone = await db.from("media").delete().in("id", ids).select("id, url, kind, content_type, bytes, width, height, created_by, created_at");
  if (gone.error) return { error };
  try { await removeFiles(gone.data.map((p) => p.url)); } catch (e) {
    console.error("Files not removed", e);
    // Keep the records, so the files can be found and removed next time.
    await asSystem()?.from("media").insert(gone.data);
    return { error };
  }
  revalidatePath("/admin/storage");
  return { done: x(`${gone.data.length} फाइलें हटाई गईं।`, `${gone.data.length} files removed.`) };
}
