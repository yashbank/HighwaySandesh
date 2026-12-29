import { InfoPage, infoIds, infoMeta } from "@/components/pages";

type Props = { params: Promise<{ id: string }> };

export const ensureStatic = "navigation";
export const generateStaticParams = () => infoIds();
export const generateMetadata = ({ params }: Props) => infoMeta("hi", params);

export default function Page({ params }: Props) {
  return <InfoPage lang="hi" params={params} />;
}
