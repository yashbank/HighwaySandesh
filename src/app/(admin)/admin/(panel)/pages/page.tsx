import { PageForm } from "@/components/admin/PageForm";
import { say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/supabase/server";

export default async function InfoPagesAdmin() {
  await requireStaff({ owner: true });
  const lang = await adminLang(), x = say(lang), { data, error } = await (await asUser()).from("pages").select("id, title_hi, title_en, body_hi, body_en, sample, updated_at").order("sort");
  if (error) throw new Error("Could not read the pages");
  return (
    <div className="stack"><div><h1>{x("जानकारी पेज", "Info pages")}</h1><p className="mut">{x("ये पेज वेबसाइट के सबसे नीचे दिखते हैं। नए पैराग्राफ के लिए एक लाइन खाली छोड़ें। छोटी हेडिंग के आगे ## लगाएं।", "These pages are linked at the bottom of the website. Leave one empty line for a new paragraph. Put ## before a small heading.")}</p></div>
      {data.map((p) => <PageForm key={`${p.id}-${p.updated_at}`} lang={lang} page={p} />)}</div>
  );
}
