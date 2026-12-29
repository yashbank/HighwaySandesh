import "server-only";
import { cookies } from "next/headers";
import type { AdminLang } from "./admin-lang";

export async function adminLang(): Promise<AdminLang> {
  return (await cookies()).get("hs-admin-lang")?.value === "en" ? "en" : "hi";
}
