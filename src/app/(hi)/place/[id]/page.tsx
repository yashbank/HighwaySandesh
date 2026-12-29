import { placeIds, topicMeta, TopicPage } from "@/components/pages";

type Props = { params: Promise<{ id: string }> };

export const ensureStatic = "navigation";
export const generateStaticParams = () => placeIds();
export const generateMetadata = ({ params }: Props) => topicMeta("hi", "place", params);

export default function Page({ params }: Props) {
  return <TopicPage lang="hi" kind="place" params={params} />;
}
