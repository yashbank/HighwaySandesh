import { SearchPage, searchMeta } from "@/components/pages";

export const metadata = searchMeta("en");

export default function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  return <SearchPage lang="en" searchParams={searchParams} />;
}
