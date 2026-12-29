import "./site.css";
import type { Metadata } from "next";
import { LAUNCHED, SITE_URL } from "@/lib/env";
import { fontVariables } from "@/lib/fonts";
import { liveTheme } from "@/lib/theme/live";
import { logoOf, themeAttributes } from "@/lib/theme/settings";
import { siteText, type Lang } from "@/lib/site-text";

// A reader's own light/dark choice wins, and is applied before the first paint.
const KEEP_MODE = `try{var m=localStorage.getItem("hs-mode");if(m==="light"||m==="dark")document.documentElement.dataset.mode=m}catch(e){}`;

export async function SiteDocument({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const theme = await liveTheme();
  return (
    <html lang={lang} className={fontVariables} {...themeAttributes(theme)} suppressHydrationWarning>
      <body><script dangerouslySetInnerHTML={{ __html: KEEP_MODE }} />{children}</body>
    </html>
  );
}

export async function siteMetadata(lang: Lang): Promise<Metadata> {
  const t = siteText(lang), { icon } = logoOf(await liveTheme());
  return {
    metadataBase: new URL(SITE_URL), title: `${t.name}: ${t.tag}`, description: t.description, icons: { icon },
    alternates: { canonical: lang === "hi" ? "/" : "/en", languages: { hi: "/", en: "/en" } },
    robots: LAUNCHED ? undefined : { index: false, follow: false },
  };
}
