import type { MetadataRoute } from "next";
import { LAUNCHED, SITE_URL } from "@/lib/env";
import { listIssues } from "@/lib/issues";
import { allLinks, infoPages, topics } from "@/lib/news";

/** Empty until launch, like robots.txt. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!LAUNCHED) return [];
  const [links, { sections, places }, pages, issues] = await Promise.all([allLinks(), topics("hi"), infoPages("hi"), listIssues("hi", 400)]);
  const both = (path: string, lastModified?: string) => ["", "/en"].map((l) => ({ url: `${SITE_URL}${l}${path}`, lastModified }));
  return [...both(""), ...sections.flatMap((s) => both(`/section/${s.id}`)), ...places.flatMap((p) => both(`/place/${p.id}`)), ...pages.flatMap((p) => both(`/info/${p.id}`)), ...(issues.length ? [...both("/epaper"), ...both("/epaper/all")] : []), ...issues.flatMap((i) => both(`/epaper/${i.slug}`)), ...links.flatMap((l) => both(`/news/${l.slug}`, l.updated))];
}
