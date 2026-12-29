import { AddPerson, Person } from "@/components/admin/Team";
import { say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/supabase/server";

export default async function TeamPage() {
  const me = await requireStaff({ owner: true }), lang = await adminLang(), x = say(lang);
  const { data, error } = await (await asUser()).from("profiles").select("id,email,full_name,role,active").order("created_at");
  if (error) throw new Error("Could not load the team");
  return (
    <div className="stack">
      <div><h1>{x("टीम", "Team")}</h1><p className="mut">{x("मालिक सब कुछ बदल सकते हैं। संपादक खबरें छापते हैं। रिपोर्टर खबरें लिखकर भेजते हैं।", "Owners can change everything. Editors publish stories. Reporters write and submit them.")}</p></div>
      <AddPerson lang={lang} />
      <section className="card"><h2 style={{ marginBottom: 10 }}>{x("लोग", "People")}</h2>{data.map((p) => <Person key={p.id} lang={lang} person={p} me={p.id === me.id} />)}</section>
    </div>
  );
}
