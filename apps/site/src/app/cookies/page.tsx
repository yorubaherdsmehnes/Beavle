import { pageMeta } from "@/lib/seo";
import "../legal.css";
import { CookiePolicyContent } from "./CookiePolicyContent";

export const metadata = pageMeta({
  title: "Cookie Policy",
  description: "How Beavle uses cookies and similar technologies.",
  path: "/cookies",
});

export default function Page() {
  return (
    <section className="section pt-12 md:pt-20">
      <div className="wrap">
        <CookiePolicyContent />
      </div>
    </section>
  );
}
