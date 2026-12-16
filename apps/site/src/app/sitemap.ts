import type { MetadataRoute } from "next";
import { PAGES, SITE_URL } from "@/config/site";
import { HELP_TOPICS, MODULES, SUITES, helpSlug, moduleSlug, suiteSlug } from "@/config/landing";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = PAGES.map((p) => ({
    url: `${SITE_URL}${p.path === "/" ? "" : p.path}`,
    lastModified: new Date(),
    changeFrequency: p.priority >= 0.8 ? ("weekly" as const) : ("monthly" as const),
    priority: p.priority,
  }));

  const detail = (paths: string[]) =>
    paths.map((path) => ({ url: `${SITE_URL}${path}`, lastModified: new Date(), changeFrequency: "monthly" as const, priority: 0.6 }));

  return [
    ...pages,
    ...detail(SUITES.map((s) => `/solutions/${suiteSlug(s.name)}`)),
    ...detail(MODULES.map((m) => `/modules/${moduleSlug(m.name)}`)),
    ...detail(HELP_TOPICS.map((t) => `/help/${helpSlug(t)}`)),
  ];
}
