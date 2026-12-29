import { VideosPage, videosMeta } from "@/components/pages";

export const metadata = videosMeta("hi");

export default function Page() {
  return <VideosPage lang="hi" />;
}
