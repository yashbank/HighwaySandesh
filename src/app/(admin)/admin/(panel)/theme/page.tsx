import { ThemeEditor } from "@/components/admin/ThemeEditor";
import { say, when } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/supabase/server";
import { DEFAULT_THEME, parseTheme } from "@/lib/theme/settings";

export default async function ThemePage() {
  await requireStaff({ owner: true });
  const lang = await adminLang(), x = say(lang), db = await asUser();
  const [draft, versions] = await Promise.all([
    db.from("theme_draft").select("settings").maybeSingle(),
    db.from("theme_versions").select("id,settings,published_at").order("id", { ascending: false }).limit(12),
  ]);
  if (draft.error || versions.error) throw new Error("Could not load the theme");
  const history = versions.data.map((v) => ({ id: v.id as number, theme: parseTheme(v.settings), when: when(lang, v.published_at) }));
  const live = history[0]?.theme ?? DEFAULT_THEME;
  return (
    <>
      <h1>{x("वेबसाइट का रूप", "Website theme")}</h1>
      <p className="mut">{x("बदलाव पहले सिर्फ यहां दिखते हैं। पाठकों को तभी दिखेंगे जब आप प्रकाशित करेंगे।", "Changes show only here first. Readers see them after you publish.")}</p>
      <ThemeEditor lang={lang} initial={draft.data ? parseTheme(draft.data.settings) : live} live={live} history={history} />
    </>
  );
}
