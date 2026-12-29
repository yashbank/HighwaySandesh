import { issueDates, paperMeta, PaperPage } from "@/components/pages";

type Props = { params: Promise<{ date: string }> };

export const ensureStatic = "navigation";
export const generateStaticParams = () => issueDates();
export const generateMetadata = ({ params }: Props) => paperMeta("en", params);

export default function Page({ params }: Props) {
  return <PaperPage lang="en" params={params} />;
}
