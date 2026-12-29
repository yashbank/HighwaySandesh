import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { asUser } from "./supabase/server";

export type Role = "owner" | "editor" | "reporter";
export type Staff = { id: string; email: string; name: string; role: Role; active: boolean; mustChangePassword: boolean };

/** The signed-in person, checked with the login service, or null. */
export const currentStaff = cache(async (): Promise<Staff | null> => {
  const db = await asUser();
  const { data } = await db.auth.getUser();
  if (!data.user) return null;
  const { data: p, error } = await db.from("profiles").select("id,email,full_name,role,active,must_change_password").eq("id", data.user.id).maybeSingle();
  if (error) throw new Error("Could not read the profile: " + error.message);
  if (!p) return { id: data.user.id, email: data.user.email ?? "", name: "", role: "reporter", active: false, mustChangePassword: false };
  return { id: p.id, email: p.email, name: p.full_name, role: p.role, active: p.active, mustChangePassword: p.must_change_password };
});

/** For pages: sends people without rights to the right place. */
export async function requireStaff(options: { owner?: boolean; editor?: boolean } = {}): Promise<Staff> {
  const staff = await currentStaff();
  if (!staff) redirect("/admin/login");
  if (!staff.active) redirect("/admin/waiting");
  if (staff.mustChangePassword) redirect("/admin/password");
  if ((options.owner && staff.role !== "owner") || (options.editor && !canPublish(staff))) redirect("/admin");
  return staff;
}

export const canPublish = (staff: { role: Role }) => staff.role === "owner" || staff.role === "editor";

/** For actions: return null instead of redirecting. */
export async function staffOrNull() {
  const staff = await currentStaff();
  return staff?.active && !staff.mustChangePassword ? staff : null;
}
export const editorOrNull = async () => { const staff = await staffOrNull(); return staff && canPublish(staff) ? staff : null; };
export const ownerOrNull = async () => { const staff = await staffOrNull(); return staff?.role === "owner" ? staff : null; };
