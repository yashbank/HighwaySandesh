import { SearchPage, searchMeta } from "@/components/pages";

export const metadata = searchMeta("hi");

export default function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  return <SearchPage lang="hi" searchParams={searchParams} />;
}
