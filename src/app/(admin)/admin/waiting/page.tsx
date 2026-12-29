import { redirect } from "next/navigation";
import { say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { currentStaff } from "@/lib/auth";
import { signOut } from "../session";

export default async function WaitingPage() {
  const x = say(await adminLang()), staff = await currentStaff();
  if (!staff) redirect("/admin/login");
  if (staff.active) redirect("/admin");
  return (
    <main className="gate"><section className="card stack">
      <h1>{x("आपका खाता चालू नहीं है", "Your account is not active")}</h1>
      <p>{x("मालिक से कहें कि वे टीम पेज पर आपका खाता चालू करें।", "Ask the owner to turn your account on from the Team page.")}</p>
      <form action={signOut}><button className="bt">{x("बाहर निकलें", "Sign out")}</button></form>
    </section></main>
  );
}
