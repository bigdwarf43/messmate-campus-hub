import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/smms/placeholder";
import { pageHead } from "@/lib/smms-config";
export const Route = createFileRoute("/insights")({
  head: () => pageHead("Insights", "Peak hours and campus dining recommendations."),
  component: Page,
});
function Page() {
  return <PlaceholderPage page="insights" />;
}
