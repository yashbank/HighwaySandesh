import { SavedPage, savedMeta } from "@/components/pages";

export const metadata = savedMeta("en");

export default function Page() {
  return <SavedPage lang="en" />;
}
