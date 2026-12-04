import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/smms/placeholder";
import { pageHead } from "@/lib/smms-config";
export const Route = createFileRoute("/scanner")({
  head: () => pageHead("Scanner Kiosk", "Simulated ID card scanner for campus mess entrances."),
  component: Page,
});
function Page() {
  return <PlaceholderPage page="scanner" />;
}
