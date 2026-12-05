import { createFileRoute } from "@tanstack/react-router";
import { FeedbackPage } from "@/components/smms/feedback";
import { pageHead } from "@/lib/smms-config";
export const Route = createFileRoute("/feedback")({
  head: () => pageHead("Feedback", "Rate your meal and see what students are saying."),
  component: FeedbackPage,
});
