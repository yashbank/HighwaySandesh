import { PreviewSite } from "@/components/site/PreviewSite";
import { frontSource, topics } from "@/lib/news";

const set = async (lang: "hi" | "en") => { const [source, { places }] = await Promise.all([frontSource(lang), topics(lang)]); return { ...source, places }; };

export default async function PreviewPage() {
  const [hi, en] = await Promise.all([set("hi"), set("en")]);
  return <PreviewSite sets={{ hi, en }} />;
}
