import { SavedPage, savedMeta } from "@/components/pages";

export const metadata = savedMeta("hi");

export default function Page() {
  return <SavedPage lang="hi" />;
}
