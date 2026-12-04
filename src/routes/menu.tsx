import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/smms/placeholder";
import { pageHead } from "@/lib/smms-config";
export const Route = createFileRoute("/menu")({
  head: () => pageHead("Menu", "Daily menus and nutrition at IIM Kozhikode."),
  component: Page,
});
function Page() {
  return <PlaceholderPage page="menu" />;
}
