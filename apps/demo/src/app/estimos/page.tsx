import EstimateView from "@/domains/estimos/EstimateView";
import { ESTIMATE_DATA } from "@/domains/estimos/estimateData";
import { DEMOS } from "@/config/demos";

export default function EstimosPage() {
  const full = DEMOS.find((d) => d.slug === "estimos")!.fullAppUrl;
  return <EstimateView data={ESTIMATE_DATA} fullAppUrl={full} />;
}
