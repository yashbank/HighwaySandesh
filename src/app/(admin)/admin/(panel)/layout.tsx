import { SideNav } from "@/components/admin/SideNav";
import { Icon } from "@/components/site/Icon";
import { roleName, say } from "@/lib/admin-lang";
import { adminLang } from "@/lib/admin-text";
import { requireStaff } from "@/lib/auth";
import { liveTheme } from "@/lib/theme/live";
import { logoOf } from "@/lib/theme/settings";
import { setAdminLang, signOut } from "../session";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff(), lang = await adminLang(), x = say(lang);
  const owner = staff.role === "owner", { logo } = logoOf(await liveTheme());
  return (
    <div className="panel" lang={lang}>
      <aside className="side">
        <img src={logo} alt={x("हाईवे संदेश", "Highway Sandesh")} style={{ width: 176, height: 60, objectFit: "contain", objectPosition: "left" }} />
        <SideNav label={x("मेन्यू", "Menu")} items={[
          { href: "/admin", label: x("होम", "Home"), icon: "home" },
          ...(owner ? [{ href: "/admin/theme", label: x("वेबसाइट का रूप", "Theme"), icon: "theme" as const }, { href: "/admin/team", label: x("टीम", "Team"), icon: "team" as const }] : []),
        ]} />
        <div className="grow" style={{ marginTop: "auto" }}><strong style={{ display: "block" }}>{staff.name || staff.email}</strong><span style={{ color: "#c9c5bd" }}>{roleName(lang, staff.role)}</span></div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          <form action={setAdminLang}><button className="nv" name="lang" value={lang === "hi" ? "en" : "hi"} style={{ border: "1px solid #6d6a70" }}>{lang === "hi" ? "English" : "हिंदी"}</button></form>
          <form action={signOut}><button className="nv" style={{ border: "1px solid #6d6a70" }}><Icon name="out" />{x("बाहर", "Sign out")}</button></form>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
