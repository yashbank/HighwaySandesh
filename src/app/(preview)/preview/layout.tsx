import "@/components/site/site.css";
import type { Metadata } from "next";
import { fontVariables } from "@/lib/fonts";
import { DEFAULT_THEME, themeAttributes } from "@/lib/theme/settings";

export const metadata: Metadata = { title: "Preview", robots: { index: false, follow: false } };

export default function PreviewDocument({ children }: { children: React.ReactNode }) {
  return <html lang="hi" className={fontVariables} {...themeAttributes(DEFAULT_THEME)} suppressHydrationWarning><body>{children}</body></html>;
}
