"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { currentStaff } from "@/lib/auth";
import { say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { connected } from "@/lib/env";
import { asUser } from "@/lib/supabase/server";

/** `go` opens the page with a full load. A plain redirect reuses what the browser remembers, which can be the old "set a password first" step. */
export type FormState = { error?: string; go?: string } | undefined;

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const x = say(await adminLang());
  if (!connected) return { error: x("डेटाबेस अभी जुड़ा नहीं है।", "The database is not connected yet.") };
  const email = String(form.get("email") ?? "").trim().toLowerCase(), password = String(form.get("password") ?? "");
  if (!email || !password) return { error: x("ईमेल और पासवर्ड दोनों लिखें।", "Enter both the email and the password.") };
  const { error } = await (await asUser()).auth.signInWithPassword({ email, password });
  if (error?.status === 429) return { error: x("बहुत बार कोशिश हुई। कुछ मिनट बाद फिर करें।", "Too many tries. Please wait a few minutes.") };
  if (error?.code === "invalid_credentials" || error?.code === "email_not_confirmed") return { error: x("ईमेल या पासवर्ड सही नहीं है।", "The email or password is not correct.") };
  if (error) return { error: x("अभी लॉगिन नहीं हो पाया। थोड़ी देर बाद कोशिश करें।", "Sign-in is not working right now. Please try again shortly.") };
  return { go: "/admin" };
}

export async function signOut() {
  await (await asUser()).auth.signOut({ scope: "local" });
  redirect("/admin/login");
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const x = say(await adminLang());
  const staff = await currentStaff();
  if (!staff?.active) redirect("/admin/login");
  const password = String(form.get("password") ?? "");
  if (password.length < 10) return { error: x("पासवर्ड कम से कम 10 अक्षर का रखें।", "Use at least 10 characters.") };
  if (password !== form.get("again")) return { error: x("दोनों पासवर्ड एक जैसे नहीं हैं।", "The two passwords do not match.") };
  const db = await asUser();
  const { error } = await db.auth.updateUser({ password });
  if (error) {
    return { error: error.code === "same_password" ? x("नया पासवर्ड पुराने से अलग रखें।", "Choose a password different from the old one.")
      : error.code === "weak_password" ? x("यह पासवर्ड आसान है। दूसरा चुनें।", "This password is too easy. Choose another.")
      : x("पासवर्ड नहीं बदला। फिर से लॉगिन करके कोशिश करें।", "The password was not changed. Sign in again and retry.") };
  }
  const { error: flag } = await db.rpc("password_changed");
  if (flag) return { error: x("पासवर्ड बदल गया, पर पेज आगे नहीं बढ़ा। फिर कोशिश करें।", "The password changed, but we could not continue. Please try again.") };
  return { go: "/admin" };
}

export async function setAdminLang(form: FormData) {
  (await cookies()).set("hs-admin-lang", form.get("lang") === "en" ? "en" : "hi", { path: "/admin", maxAge: 31_536_000, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
}
