import { pageMeta } from "@/lib/seo";
import "../legal.css";
import { TermsOfUseContent } from "./TermsOfUseContent";

export const metadata = pageMeta({
  title: "Terms of Use",
  description: "The terms governing your use of Beavle.",
  path: "/terms",
});

export default function Page() {
  return (
    <section className="section pt-12 md:pt-20">
      <div className="wrap">
        <TermsOfUseContent />
      </div>
    </section>
  );
}
