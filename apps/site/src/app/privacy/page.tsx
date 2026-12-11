import { pageMeta } from "@/lib/seo";
import "../legal.css";
import { PrivacyPolicyContent } from "./PrivacyPolicyContent";

export const metadata = pageMeta({
  title: "Privacy Policy",
  description: "How Beavle collects, uses and protects your personal information.",
  path: "/privacy",
});

export default function Page() {
  return (
    <section className="section pt-12 md:pt-20">
      <div className="wrap">
        <PrivacyPolicyContent />
      </div>
    </section>
  );
}
