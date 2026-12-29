import { issueDates, paperMeta, PaperPage } from "@/components/pages";

type Props = { params: Promise<{ date: string }> };

export const ensureStatic = "navigation";
export const generateStaticParams = () => issueDates();
export const generateMetadata = ({ params }: Props) => paperMeta("hi", params);

export default function Page({ params }: Props) {
  return <PaperPage lang="hi" params={params} />;
}
