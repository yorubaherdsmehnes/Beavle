import { notFound } from "next/navigation";

// This route was copied over from the marketing site (apps/site) without its dependencies
// (@/lib/seo, @/components/SubPage, MiniHero, forms), which broke `next build`.
// The demo app has no suite pages, so this just returns a 404. Safe to delete the whole /suites folder instead.
export default function SuitePage() {
  notFound();
}
