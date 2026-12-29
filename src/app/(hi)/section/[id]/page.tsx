import { sectionIds, topicMeta, TopicPage } from "@/components/pages";

type Props = { params: Promise<{ id: string }> };

export const ensureStatic = "navigation";
export const generateStaticParams = () => sectionIds();
export const generateMetadata = ({ params }: Props) => topicMeta("hi", "section", params);

export default function Page({ params }: Props) {
  return <TopicPage lang="hi" kind="section" params={params} />;
}
