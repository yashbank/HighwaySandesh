import type { MetadataRoute } from "next";
import { LAUNCHED } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return { rules: LAUNCHED ? { userAgent: "*", allow: "/", disallow: ["/admin", "/preview"] } : { userAgent: "*", disallow: "/" } };
}
