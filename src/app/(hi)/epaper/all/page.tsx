import { papersMeta, PapersPage } from "@/components/pages";

export const metadata = papersMeta("hi");

export default function Page() {
  return <PapersPage lang="hi" />;
}
