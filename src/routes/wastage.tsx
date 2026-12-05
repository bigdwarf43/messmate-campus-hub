import { createFileRoute } from "@tanstack/react-router";
import { WastagePage } from "@/components/smms/wastage";
import { pageHead } from "@/lib/smms-config";
export const Route = createFileRoute("/wastage")({
  head: () =>
    pageHead("Wastage", "Food prepared, consumed and wasted, with tomorrow's prep forecast."),
  component: WastagePage,
});
