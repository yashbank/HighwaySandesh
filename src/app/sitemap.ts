import type { MetadataRoute } from "next";
import { LAUNCHED, SITE_URL } from "@/lib/env";
import { allLinks, topics } from "@/lib/news";

/** Empty until launch, like robots.txt. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!LAUNCHED) return [];
  const [links, { sections, places }] = await Promise.all([allLinks(), topics("hi")]);
  const both = (path: string, lastModified?: string) => ["", "/en"].map((l) => ({ url: `${SITE_URL}${l}${path}`, lastModified }));
  return [...both(""), ...sections.flatMap((s) => both(`/section/${s.id}`)), ...places.flatMap((p) => both(`/place/${p.id}`)), ...links.flatMap((l) => both(`/news/${l.slug}`, l.updated))];
}
