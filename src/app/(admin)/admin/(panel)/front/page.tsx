import { AlertForm } from "@/components/admin/AlertForm";
import { FrontEditor } from "@/components/admin/FrontEditor";
import { say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { requireStaff } from "@/lib/auth";
import { parsePlan } from "@/lib/front";
import { frontSource } from "@/lib/news";
import { asUser } from "@/lib/supabase/server";
import { liveTheme } from "@/lib/theme/live";

export default async function FrontAdmin() {
  await requireStaff({ editor: true });
  const lang = await adminLang(), x = say(lang), db = await asUser();
  const [set, theme, source] = await Promise.all([db.from("front_settings").select("settings, alert_hi, alert_en").single(), liveTheme(), frontSource(lang)]);
  if (set.error) throw new Error("Could not read the front page");
  const stories = source.all.filter((s) => s.kind === "story" && s.img).map((s) => ({ id: s.id, title: s.title, img: s.img!, pos: s.pos, lead: s.lead }));
  return (
    <>
      <h1>{x("पहला पेज", "Front page")}</h1><p className="mut">{x("बदलाव झलक में तुरंत दिखते हैं। पाठकों को सेव करने के बाद दिखेंगे।", "Changes show in the preview at once. Readers see them after you save.")}</p>
      <div style={{ marginTop: 18 }}><AlertForm lang={lang} hi={set.data.alert_hi} en={set.data.alert_en} /></div>
      <FrontEditor lang={lang} plan={parsePlan(set.data.settings)} stories={stories} theme={theme} />
    </>
  );
}
