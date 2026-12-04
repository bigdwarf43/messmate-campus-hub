import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "@/components/smms/placeholder";
import { pageHead } from "@/lib/smms-config";
export const Route = createFileRoute("/settings")({
  head: () => pageHead("Settings", "Your SMMS profile, campus mess capacities and meal timings."),
  component: SettingsPage,
});
