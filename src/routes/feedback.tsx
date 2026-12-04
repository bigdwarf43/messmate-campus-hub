import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/smms/placeholder";
import { pageHead } from "@/lib/smms-config";
export const Route = createFileRoute("/feedback")({
  head: () => pageHead("Feedback", "Student meal feedback at IIM Kozhikode."),
  component: Page,
});
function Page() {
  return <PlaceholderPage page="feedback" />;
}
