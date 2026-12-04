import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/smms/placeholder";
import { pageHead } from "@/lib/smms-config";
export const Route = createFileRoute("/wastage")({
  head: () => pageHead("Wastage", "Food wastage tracking for campus messes."),
  component: Page,
});
function Page() {
  return <PlaceholderPage page="wastage" />;
}
