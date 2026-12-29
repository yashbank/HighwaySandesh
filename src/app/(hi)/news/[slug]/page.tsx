import { StoryPage, storyMeta, storySlugs } from "@/components/pages";

type Props = { params: Promise<{ slug: string }> };

// The first reader waits for the whole story, so links shared on WhatsApp and
// search engines always get the full page.
export const ensureStatic = "navigation";
export const generateStaticParams = () => storySlugs();
export const generateMetadata = ({ params }: Props) => storyMeta("hi", params);

export default function Page({ params }: Props) {
  return <StoryPage lang="hi" params={params} />;
}
