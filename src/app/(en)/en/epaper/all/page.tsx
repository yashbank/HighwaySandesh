import { papersMeta, PapersPage } from "@/components/pages";

export const metadata = papersMeta("en");

export default function Page() {
  return <PapersPage lang="en" />;
}
