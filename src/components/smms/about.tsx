import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Ban,
  Cpu,
  Database,
  Gauge,
  Info,
  LayoutDashboard,
  LogIn,
  ScanLine,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const problems = [
  {
    title: "Long queues",
    text: "Students arrive at the same peak minutes without knowing which mess is free.",
  },
  { title: "Limited seating", text: "Seats fill up at one mess while another nearby has room." },
  {
    title: "Meal satisfaction",
    text: "There is no quick, structured way to tell the mess what worked and what didn’t.",
  },
  {
    title: "Food waste",
    text: "Quantities are cooked by habit, not by expected demand or feedback.",
  },
];
const features = [
  "Live crowd board for Phase 5, J and H Mess: seats, occupancy, wait time and crowd level",
  "The common weekly menu with estimated nutrition per item, editable by mess staff",
  "Meal feedback on taste, quality, hygiene and satisfaction",
  "Peak-hour predictions and “best time to eat” recommendations",
  "Alerts when a mess becomes less crowded",
  "Food wastage tracking with a next-day preparation forecast",
];
const upgrades = [
  {
    icon: ScanLine,
    title: "Real ID scanner integration",
    text: "The existing card scanners send entry events to the system instead of the simulated kiosk.",
  },
  {
    icon: Cpu,
    title: "Exit scanning or occupancy sensors",
    text: "Exact counts replace the dining-duration estimate.",
  },
  {
    icon: LayoutDashboard,
    title: "Admin dashboard",
    text: "Mess management monitors occupancy, updates menus, analyses feedback and tracks waste.",
  },
  {
    icon: LogIn,
    title: "Real university sign-in",
    text: "Institutional single sign-on replaces the demo code.",
  },
];

export function AboutPage() {
  return (
    <>
      <p className="mb-2 text-xs font-medium text-muted-foreground">ABOUT THIS PROTOTYPE</p>
      <h1 className="text-3xl font-bold">Smart Mess Management System</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
        A showcase of how IIM Kozhikode’s three campus messes could use the ID card scanners they
        already have to make dining faster, more comfortable and less wasteful.
      </p>

      <h2 className="mt-10 text-lg font-bold">The problem</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {problems.map((p) => (
          <div key={p.title} className="panel p-5">
            <p className="text-sm font-semibold text-primary">{p.title}</p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">{p.text}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-10 text-lg font-bold">What the system does</h2>
      <ul className="panel mt-4 divide-y px-5">
        {features.map((f) => (
          <li key={f} className="py-3 text-sm">
            {f}
          </li>
        ))}
      </ul>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <section className="panel p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Gauge size={19} className="text-primary" />
            How occupancy is estimated
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            The mess scanners record students <strong className="text-foreground">entering</strong>,
            not leaving. So the system counts entries in the last N minutes, where N is the average
            dining duration for that meal (adjustable in Settings). Occupancy is capped at the seat
            capacity; anyone beyond that is counted as queueing, and the wait is estimated from how
            quickly seats free up.
          </p>
        </section>
        <section className="panel p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Database size={19} className="text-primary" />
            About the data
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            The December 2026 menu and meal timings are real. Footfall, feedback and wastage figures
            are <strong className="text-foreground">simulated</strong> but realistic, and everything
            you enter is saved only in this browser. Nutrition values are estimates per standard
            serving.
          </p>
        </section>
      </div>

      <div className="mt-6 flex items-start gap-3 rounded-xl border bg-accent/50 p-5">
        <Ban size={18} className="mt-0.5 shrink-0 text-moderate" />
        <p className="text-sm leading-6">
          <strong>No seat reservation, by design.</strong> The goal is to spread diners across
          messes and time slots with good information, not to hold seats.
        </p>
      </div>

      <h2 className="mt-10 text-lg font-bold">Future upgrades</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {upgrades.map((u) => (
          <div key={u.title} className="panel flex items-start gap-3 p-5">
            <u.icon size={20} className="mt-0.5 shrink-0 text-primary" />
            <div>
              <p className="text-sm font-semibold">{u.title}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{u.text}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-3">
        <Button asChild>
          <Link to="/">
            Open the live crowd board
            <ArrowUpRight />
          </Link>
        </Button>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Info size={14} />
          Prototype · simulated data
        </span>
      </div>
    </>
  );
}
