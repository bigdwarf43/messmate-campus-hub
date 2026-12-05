import { createFileRoute } from "@tanstack/react-router";
import { KioskPage } from "@/components/smms/kiosk";
import { pageHead } from "@/lib/smms-config";
export const Route = createFileRoute("/scanner")({
  head: () => pageHead("Scanner Kiosk", "Simulated ID card scanner for campus mess entrances."),
  component: KioskPage,
});
