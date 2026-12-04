import {
  Utensils,
  ChartNoAxesCombined,
  MessageSquare,
  Leaf,
  ScanLine,
  Settings,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { useSession } from "./session";
import { EMAIL_DOMAIN, meals, messes } from "@/lib/smms-config";
import { useSimulation } from "./simulation-context";
import { ClockLabel } from "./demo-controls";
const pages = {
  menu: {
    title: "Menu",
    subtitle: "Something good is on the menu.",
    icon: Utensils,
    upcoming: "Daily menus & nutrition",
    description: "Menus for Phase 5, J and H Mess will appear here.",
  },
  insights: {
    title: "Insights",
    subtitle: "A better time for every mealtime.",
    icon: ChartNoAxesCombined,
    upcoming: "Peak hours & recommendations",
    description: "Campus dining patterns and recommended meal times will appear here.",
  },
  feedback: {
    title: "Feedback",
    subtitle: "Your plate. Your perspective.",
    icon: MessageSquare,
    upcoming: "Meal feedback",
    description: "Meal ratings and student feedback will appear here.",
  },
  wastage: {
    title: "Wastage",
    subtitle: "Every plate counts.",
    icon: Leaf,
    upcoming: "Food wastage tracking",
    description: "Daily wastage records and campus trends will appear here.",
  },
  scanner: {
    title: "Scanner Kiosk",
    subtitle: "At the entrance, ready for mealtime.",
    icon: ScanLine,
    upcoming: "ID card scanner simulation",
    description: "Simulated mess entries and exits will appear here.",
  },
} as const;
export function PlaceholderPage({ page }: { page: keyof typeof pages }) {
  const config = pages[page];
  const { session } = useSession();
  return (
    <>
      <h1 className="text-3xl font-bold">{config.title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">{config.subtitle}</p>
      {page === "insights" && (
        <div className="mt-4">
          <ClockLabel />
        </div>
      )}
      <div className="mt-14 flex min-h-72 flex-col items-center justify-center text-center">
        <span className="grid h-20 w-20 place-items-center rounded-2xl bg-secondary text-primary">
          <config.icon size={34} strokeWidth={1.5} />
        </span>
        <span className="mt-6 rounded-full bg-accent px-3 py-1 text-[10px] font-medium text-moderate">
          COMING NEXT
        </span>
        <h2 className="mt-4 text-xl font-bold">{config.upcoming}</h2>
        <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
          {config.description}
        </p>
        {session?.role === "Mess Staff" && (page === "wastage" || page === "scanner") && (
          <p className="mt-6 flex items-center gap-2 text-xs text-primary">
            <ShieldCheck size={15} />
            Mess Staff view · staff forms coming next
          </p>
        )}
      </div>
    </>
  );
}
export function SettingsPage() {
  const { session } = useSession();
  const { durations, setDuration, storageError } = useSimulation();
  return (
    <>
      <h1 className="text-3xl font-bold">Settings</h1>
      <p className="mt-3 text-sm text-muted-foreground">Your profile and campus dining details.</p>
      <section className="mt-8">
        <h2 className="mb-4 text-lg font-bold">Your profile</h2>
        <div className="panel flex flex-wrap justify-between gap-5 p-6">
          <div>
            <p className="text-xs text-muted-foreground">Institutional email</p>
            <p className="mt-2 break-all text-sm font-medium">{session?.email}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Current role</p>
            <p className="mt-2 text-sm font-semibold text-primary">{session?.role}</p>
          </div>
        </div>
      </section>
      <section className="mt-8">
        <h2 className="mb-4 text-lg font-bold">
          Meal timings <span className="ml-2 text-xs font-normal text-muted-foreground">IST</span>
        </h2>
        <div className="panel divide-y px-6">
          {meals.map((meal) => (
            <div key={meal.name} className="flex justify-between gap-3 py-4 text-sm">
              <span className="flex items-center gap-2">
                <Clock size={15} className="text-muted-foreground" />
                {meal.name}
              </span>
              <span className="text-muted-foreground">
                {meal.start} – {meal.end}
              </span>
            </div>
          ))}
        </div>
      </section>
      <section className="mt-8">
        <h2 className="mb-2 text-lg font-bold">Average dining duration</h2>
        <p className="mb-4 text-xs leading-6 text-muted-foreground">
          Minutes used to estimate occupancy from entry-only scans.
        </p>
        <div className="panel divide-y px-6">
          {meals.map((meal) => (
            <div key={meal.name} className="flex items-center justify-between gap-4 py-4">
              <label htmlFor={`duration-${meal.name}`} className="text-sm">
                {meal.name}
              </label>
              <div className="flex items-center gap-2">
                <input
                  id={`duration-${meal.name}`}
                  type="number"
                  min={1}
                  max={120}
                  step={1}
                  className="duration-input"
                  value={durations[meal.name]}
                  onChange={(e) => setDuration(meal.name, Number(e.target.value))}
                />
                <span className="text-xs text-muted-foreground">min</span>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground" role="status">
          {storageError
            ? "Browser storage is unavailable. Changes apply to this session only."
            : "Saved in this browser · Crowd estimates update automatically."}
        </p>
      </section>
      <section className="mt-8">
        <h2 className="mb-4 text-lg font-bold">Campus messes</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {messes.map((mess) => (
            <div key={mess.id} className="panel p-5">
              <p className="text-sm font-semibold">{mess.name}</p>
              <p className="mt-2 text-xs text-muted-foreground">{mess.seats} seats</p>
            </div>
          ))}
        </div>
      </section>
      <p className="mt-8 text-xs leading-6 text-muted-foreground">
        Institutional domain: {EMAIL_DOMAIN}
        <br />
        Prototype · simulated data · stored in this browser
      </p>
    </>
  );
}
