import { paperMeta, PaperPage } from "@/components/pages";

export const generateMetadata = () => paperMeta("hi");

export default function Page() {
  return <PaperPage lang="hi" />;
}
