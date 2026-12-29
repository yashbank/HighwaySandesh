import { PreviewSite } from "@/components/site/PreviewSite";
import { frontPage, topics } from "@/lib/news";

const set = async (lang: "hi" | "en") => { const [data, { places }] = await Promise.all([frontPage(lang), topics(lang)]); return { data, places }; };

export default async function PreviewPage() {
  const [hi, en] = await Promise.all([set("hi"), set("en")]);
  return <PreviewSite sets={{ hi, en }} />;
}
