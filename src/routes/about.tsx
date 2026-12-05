import { createFileRoute } from "@tanstack/react-router";
import { AboutPage } from "@/components/smms/about";
import { pageHead } from "@/lib/smms-config";
export const Route = createFileRoute("/about")({
  head: () =>
    pageHead(
      "About this prototype",
      "What the Smart Mess Management System does and how it works.",
    ),
  component: AboutPage,
});
