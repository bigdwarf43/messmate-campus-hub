import { createFileRoute } from "@tanstack/react-router";
import { InsightsPage } from "@/components/smms/insights";
import { pageHead } from "@/lib/smms-config";
export const Route = createFileRoute("/insights")({
  head: () => pageHead("Insights", "Peak hours and campus dining recommendations."),
  component: InsightsPage,
});
