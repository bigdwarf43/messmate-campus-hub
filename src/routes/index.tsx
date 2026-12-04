import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/smms/home";
import { pageHead } from "@/lib/smms-config";
import food from "@/assets/kerala-thali.asset.json";
export const Route = createFileRoute("/")({
  head: () => {
    const head = pageHead("Home", "Your IIM Kozhikode campus messes and daily meal timings.");
    return {
      meta: [
        ...head.meta,
        { property: "og:image", content: food.url },
        { name: "twitter:image", content: food.url },
      ],
    };
  },
  component: HomePage,
});
