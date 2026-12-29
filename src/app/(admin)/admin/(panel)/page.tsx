import Link from "next/link";
import { say, when } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/supabase/server";

export default async function AdminHome() {
  const staff = await requireStaff(), lang = await adminLang(), x = say(lang);
  const { data } = staff.role === "reporter" ? { data: [] } : await (await asUser()).from("activity").select("id,action,created_at").order("id", { ascending: false }).limit(6);
  const label: Record<string, string> = { "theme.published": x("वेबसाइट का नया रूप प्रकाशित हुआ", "A new website look was published"), "staff.changed": x("टीम में बदलाव हुआ", "The team was changed") };
  return (
    <div className="stack">
      <h1>{x("नमस्ते", "Hello")}{staff.name && `, ${staff.name}`}</h1>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        {staff.role === "owner" && <><Link className="bt p" href="/admin/theme">{x("वेबसाइट का रूप बदलें", "Change the website look")}</Link><Link className="bt" href="/admin/team">{x("टीम देखें", "See the team")}</Link></>}
        <a className="bt" href="/" target="_blank" rel="noreferrer">{x("वेबसाइट देखें", "View the website")}</a>
        <Link className="bt" href="/admin/password">{x("पासवर्ड बदलें", "Change password")}</Link>
      </div>
      {staff.role !== "reporter" && <section className="card"><h2 style={{ marginBottom: 10 }}>{x("हाल के बदलाव", "Recent changes")}</h2>
        {data?.length ? data.map((a) => <div className="row" key={a.id}><span style={{ flex: 1 }}>{label[a.action] ?? a.action}</span><span className="mut">{when(lang, a.created_at)}</span></div>) : <p>{x("अभी कोई बदलाव नहीं हुआ है।", "No changes yet.")}</p>}
      </section>}
    </div>
  );
}
