"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { ownerOrNull } from "@/lib/auth";
import { asSystem, asUser } from "@/lib/supabase/server";

export type TeamState = { error?: string; done?: string; password?: { email: string; value: string } } | undefined;

const ROLE = z.enum(["owner", "editor", "reporter"]);
const LETTERS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const temporaryPassword = () => Array.from({ length: 14 }, () => LETTERS[randomInt(LETTERS.length)]).join("");

async function start() {
  const x = say(await adminLang()), owner = await ownerOrNull(), system = asSystem();
  const stop = !owner ? x("यह काम सिर्फ मालिक कर सकते हैं।", "Only the owner can do this.") : !system ? x("सर्वर की सेटिंग अधूरी है: SUPABASE_SECRET_KEY जोड़ें।", "A server setting is missing: add SUPABASE_SECRET_KEY.") : null;
  return { x, owner, system, stop };
}

export async function addPerson(_: TeamState, form: FormData): Promise<TeamState> {
  const { x, owner, system, stop } = await start();
  if (stop || !owner || !system) return { error: stop! };
  const input = z.object({ email: z.email().max(200), name: z.string().trim().min(1).max(80), role: ROLE }).safeParse({ email: String(form.get("email") ?? "").trim().toLowerCase(), name: form.get("name"), role: form.get("role") });
  if (!input.success) return { error: x("नाम और सही ईमेल लिखें।", "Enter a name and a valid email.") };
  const { email, name, role } = input.data;

  const invite = await system.from("staff_invites").upsert({ email, role, full_name: name, invited_by: owner.id });
  if (invite.error) return { error: x("सेव नहीं हुआ। फिर कोशिश करें।", "Not saved. Please try again.") };
  const password = temporaryPassword();
  const { error } = await system.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { temporary_password: true } });
  if (error) {
    await system.from("staff_invites").delete().eq("email", email);
    return { error: error.code === "email_exists" ? x("यह ईमेल पहले से जुड़ा है।", "This email is already added.") : x("व्यक्ति नहीं जुड़ा। फिर कोशिश करें।", "The person was not added. Please try again.") };
  }
  revalidatePath("/admin/team");
  return { password: { email, value: password } };
}

export async function updatePerson(_: TeamState, form: FormData): Promise<TeamState> {
  const x = say(await adminLang());
  if (!(await ownerOrNull())) return { error: x("यह काम सिर्फ मालिक कर सकते हैं।", "Only the owner can do this.") };
  const input = z.object({ id: z.uuid(), role: ROLE, active: z.enum(["yes", "no"]) }).safeParse(Object.fromEntries(form));
  if (!input.success) return { error: x("सेव नहीं हुआ। फिर कोशिश करें।", "Not saved. Please try again.") };
  const { data, error } = await (await asUser()).from("profiles").update({ role: input.data.role, active: input.data.active === "yes" }).eq("id", input.data.id).select("id");
  if (error?.message.includes("last_owner")) return { error: x("कम से कम एक मालिक रहना जरूरी है।", "There must be at least one owner.") };
  if (error || !data?.length) return { error: x("सेव नहीं हुआ। फिर कोशिश करें।", "Not saved. Please try again.") };
  revalidatePath("/admin/team");
  return { done: x("सेव हो गया", "Saved") };
}

export async function newPassword(_: TeamState, form: FormData): Promise<TeamState> {
  const { x, owner, system, stop } = await start();
  if (stop || !owner || !system) return { error: stop! };
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success || id.data === owner.id) return { error: x("अपना पासवर्ड होम पेज से बदलें।", "Change your own password from the Home page.") };
  const { data: person } = await system.from("profiles").select("email").eq("id", id.data).maybeSingle();
  if (!person) return { error: x("यह व्यक्ति नहीं मिला।", "This person was not found.") };
  const password = temporaryPassword();
  const flag = await system.from("profiles").update({ must_change_password: true }).eq("id", id.data);
  const change = flag.error ? null : await system.auth.admin.updateUserById(id.data, { password });
  if (!change || change.error) return { error: x("पासवर्ड नहीं बदला। फिर कोशिश करें।", "The password was not changed. Please try again.") };
  return { password: { email: person.email, value: password } };
}
