import { SiteDocument, siteMetadata } from "@/components/site/SiteDocument";

export const generateMetadata = () => siteMetadata("en");

export default function Layout({ children }: { children: React.ReactNode }) {
  return <SiteDocument lang="en">{children}</SiteDocument>;
}
