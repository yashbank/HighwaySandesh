import { redirect } from "next/navigation";
import { GateForm } from "@/components/admin/Gate";
import { say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { currentStaff } from "@/lib/auth";
import { connected } from "@/lib/env";
import { signIn } from "../session";

export default async function LoginPage() {
  const x = say(await adminLang());
  if (connected && (await currentStaff())) redirect("/admin");
  return (
    <main className="gate"><section className="card">
      <h1>{x("एडमिन लॉगिन", "Admin sign-in")}</h1>
      <p className="mut">{x("लॉगिन आपको मालिक से मिलेगा।", "The owner gives you your sign-in.")}</p>
      <GateForm action={signIn} button={x("लॉगिन करें", "Sign in")} busy={x("जांच रहे हैं…", "Checking…")} fields={[
        { name: "email", label: x("ईमेल", "Email"), type: "email", autoComplete: "username" },
        { name: "password", label: x("पासवर्ड", "Password"), type: "password", autoComplete: "current-password" },
      ]} />
    </section></main>
  );
}
