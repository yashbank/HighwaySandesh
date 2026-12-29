import { placeIds, topicMeta, TopicPage } from "@/components/pages";

type Props = { params: Promise<{ id: string }> };

export const ensureStatic = "navigation";
export const generateStaticParams = () => placeIds();
export const generateMetadata = ({ params }: Props) => topicMeta("en", "place", params);

export default function Page({ params }: Props) {
  return <TopicPage lang="en" kind="place" params={params} />;
}
