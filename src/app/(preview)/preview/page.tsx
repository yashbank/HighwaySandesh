import { PreviewSite } from "@/components/site/PreviewSite";
import { listIssues } from "@/lib/issues";
import { frontSource, topics } from "@/lib/news";

const set = async (lang: "hi" | "en") => { const [source, { places }, [paper]] = await Promise.all([frontSource(lang), topics(lang), listIssues(lang, 1)]); return { ...source, places, paper: paper ?? null }; };

export default async function PreviewPage() {
  const [hi, en] = await Promise.all([set("hi"), set("en")]);
  return <PreviewSite sets={{ hi, en }} />;
}
