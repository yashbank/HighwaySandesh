import { SiteDocument, siteMetadata } from "@/components/site/SiteDocument";

export const generateMetadata = () => siteMetadata("hi");

export default function Layout({ children }: { children: React.ReactNode }) {
  return <SiteDocument lang="hi">{children}</SiteDocument>;
}
