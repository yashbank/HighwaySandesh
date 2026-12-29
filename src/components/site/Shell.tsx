import Link from "next/link";
import type { ReactNode } from "react";
import { siteText, to, type Lang } from "@/lib/site-text";
import { Header } from "./Header";
import { Icon, type IconName } from "./Icon";

export type ShellProps = { lang: Lang; path: string; logo: string; soundAllowed: boolean; videos?: boolean; pages: { id: string; title: string }[]; children: ReactNode };

/** Header, footer and phone bar around every reader page. */
export function Shell({ lang, path, logo, soundAllowed, videos = false, pages, children }: ShellProps) {
  // Pages the reader has left stay hidden in the document, so each main part needs its own id.
  const main = `main${path.replace(/\W+/g, "-")}`;
  const t = siteText(lang), quiet = { margin: "8px 0 0", color: "#d0ccc4" };
  const tabs: [string, string, IconName][] = [["/", t.home, "home"], ["/section/rajasthan", t.news, "news"], videos ? ["/videos", t.video, "video"] : ["/search", t.search, "search"], ["/#epaper", t.epaper, "paper"]];
  return (
    <div className="hs">
      <a className="skip" href={`#${main}`}>{t.skip}</a>
      <Header lang={lang} path={path} logo={logo} soundAllowed={soundAllowed} videos={videos} />
      <main id={main} tabIndex={-1}>{children}</main>
      <footer id="contact" style={{ background: "var(--night)", color: "#fff" }}>
        <div className="foot" aria-hidden="true" />
        <div className="wrap" style={{ paddingBlock: "50px 30px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(230px, 100%), 1fr))", gap: "34px 48px" }}>
          <div><img src={logo} alt="" style={{ width: 230, maxHeight: 90, objectFit: "contain", objectPosition: "left" }} /><p style={{ ...quiet, marginTop: 12 }}>{t.tag}<br />RNI No. RAJBIL/2012/68344</p></div>
          <div><strong className="d" style={{ fontSize: 21 }}>{t.contact}</strong><p style={quiet}><a className="ln" href="tel:+919251439001">9251439001</a><a className="ln" href="tel:+919829095933">9829095933</a><a className="ln" href="mailto:highwaysandeshjpr@gmail.com" style={{ overflowWrap: "anywhere" }}>highwaysandeshjpr@gmail.com</a></p></div>
          <div><strong className="d" style={{ fontSize: 21 }}>{t.office}</strong><p style={quiet}>{t.address}</p></div>
          <div><strong className="d" style={{ fontSize: 21 }}>{t.sections}</strong><p style={quiet}><Link className="ln" href={to(lang, "/search")}>{t.search}</Link><Link className="ln" href={to(lang, "/saved")}>{t.savedPage}</Link></p></div>
          {pages.length > 0 && <div><strong className="d" style={{ fontSize: 21 }}>{t.info}</strong><p style={quiet}>{pages.map((p) => <Link key={p.id} className="ln" href={to(lang, `/info/${p.id}`)}>{p.title}</Link>)}</p></div>}
        </div>
      </footer>
      <nav className="tab" aria-label={t.sections}>
        {tabs.map(([href, label, icon]) => <Link key={href} href={to(lang, href)} aria-current={path === href ? "page" : undefined}><Icon name={icon} size={24} />{label}</Link>)}
      </nav>
    </div>
  );
}
