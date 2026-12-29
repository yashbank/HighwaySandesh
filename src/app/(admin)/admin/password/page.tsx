import { redirect } from "next/navigation";
import { GateForm } from "@/components/admin/Gate";
import { say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { currentStaff } from "@/lib/auth";
import { changePassword } from "../session";

export default async function PasswordPage() {
  const x = say(await adminLang()), staff = await currentStaff();
  if (!staff) redirect("/admin/login");
  if (!staff.active) redirect("/admin/waiting");
  return (
    <main className="gate"><section className="card">
      <h1>{x("नया पासवर्ड", "New password")}</h1>
      <p className="mut">{x("कम से कम 10 अक्षर। इसे किसी को न बताएं।", "At least 10 characters. Do not share it.")}</p>
      <GateForm action={changePassword} button={x("पासवर्ड बदलें", "Change password")} busy={x("बदल रहे हैं…", "Changing…")} fields={[
        { name: "password", label: x("नया पासवर्ड", "New password"), type: "password", autoComplete: "new-password" },
        { name: "again", label: x("फिर से लिखें", "Type it again"), type: "password", autoComplete: "new-password" },
      ]} />
      {!staff.mustChangePassword && <p style={{ marginTop: 16 }}><a href="/admin">{x("वापस जाएं", "Go back")}</a></p>}
    </section></main>
  );
}
