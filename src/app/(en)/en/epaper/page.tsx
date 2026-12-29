import { paperMeta, PaperPage } from "@/components/pages";

export const generateMetadata = () => paperMeta("en");

export default function Page() {
  return <PaperPage lang="en" />;
}
