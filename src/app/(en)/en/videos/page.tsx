import { VideosPage, videosMeta } from "@/components/pages";

export const metadata = videosMeta("en");

export default function Page() {
  return <VideosPage lang="en" />;
}
