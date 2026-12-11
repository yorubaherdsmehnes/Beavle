import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/site";

// AI crawlers are listed on purpose: the goal is to be found and quoted
// correctly. Remove a name here to opt that crawler out.
const AI_CRAWLERS = [
  "GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User",
  "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended", "CCBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/ingest/"] },
      { userAgent: AI_CRAWLERS, allow: "/", disallow: ["/ingest/"] },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
