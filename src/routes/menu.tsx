import { createFileRoute } from "@tanstack/react-router";
import { MenuPage } from "@/components/smms/menu";
import { pageHead } from "@/lib/smms-config";
export const Route = createFileRoute("/menu")({
  head: () => pageHead("Menu", "Daily menus and nutrition at IIM Kozhikode."),
  component: MenuPage,
});
