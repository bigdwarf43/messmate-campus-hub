import { useEffect, useState } from "react";
import { Clock, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { EMAIL_DOMAIN, meals, messes } from "@/lib/smms-config";
import { validThresholds, type MessId, type SimulationSettings } from "@/lib/simulation";
import { useSession } from "./session";
import { useSimulation } from "./simulation-context";
import { useDemoData } from "./demo-data-context";

type Draft = { capacities: Record<MessId, string>; moderate: string; high: string; full: string };
const toDraft = (s: SimulationSettings): Draft => ({
  capacities: {
    "phase-5": String(s.capacities["phase-5"]),
    j: String(s.capacities.j),
    h: String(s.capacities.h),
  },
  moderate: String(s.thresholds.moderate),
  high: String(s.thresholds.high),
  full: String(s.thresholds.full),
});

export function SettingsPage() {
  const { session } = useSession();
  const { durations, setDuration, settings, updateSettings, storageError } = useSimulation();
  const { resetDemoData } = useDemoData();
  const [draft, setDraft] = useState<Draft>(() => toDraft(settings));
  const [error, setError] = useState("");
  useEffect(() => setDraft(toDraft(settings)), [settings]);

  const save = () => {
    const capacities = Object.fromEntries(
      messes.map((m) => [m.id, Number(draft.capacities[m.id])]),
    ) as Record<MessId, number>;
    const thresholds = {
      moderate: Number(draft.moderate),
      high: Number(draft.high),
      full: Number(draft.full),
    };
    if (
      messes.some(
        (m) =>
          !Number.isInteger(capacities[m.id]) || capacities[m.id] < 1 || capacities[m.id] > 5000,
      )
    )
      return setError("Seat capacity must be a whole number from 1 to 5,000.");
    if (!validThresholds(thresholds))
      return setError(
        "Thresholds must increase: Moderate < High < Full, and Full can be at most 100%.",
      );
    setError("");
    if (updateSettings({ capacities, thresholds })) toast.success("Settings saved");
  };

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
        <p className="mb-4 max-w-2xl text-xs leading-6 text-muted-foreground">
          Scanners log entries only, so occupancy is estimated from entries in the last N minutes.
          Future upgrade: exit scanning or occupancy sensors for exact counts.
        </p>
        <div className="panel divide-y px-6">
          {meals.map((meal) => (
            <div
              key={meal.name}
              className="grid gap-3 py-5 sm:grid-cols-[160px_1fr_70px] sm:items-center"
            >
              <span id={`duration-label-${meal.name}`} className="text-sm">
                {meal.name}
              </span>
              <Slider
                min={5}
                max={45}
                step={1}
                value={[durations[meal.name]]}
                onValueChange={([value]) => value !== undefined && setDuration(meal.name, value)}
                aria-labelledby={`duration-label-${meal.name}`}
              />
              <span className="text-sm font-semibold text-primary sm:text-right">
                {durations[meal.name]} min
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="mb-2 text-lg font-bold">Seats and crowd levels</h2>
        <p className="mb-4 text-xs leading-6 text-muted-foreground">
          Changes apply to the live crowd board, insights and alerts immediately after saving.
        </p>
        <div className="panel p-6">
          <div className="grid gap-4 sm:grid-cols-3">
            {messes.map((mess) => (
              <label key={mess.id} className="text-sm">
                <span className="font-medium">{mess.name}</span>
                <span className="mt-2 flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    className="duration-input w-24"
                    value={draft.capacities[mess.id]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        capacities: { ...draft.capacities, [mess.id]: e.target.value },
                      })
                    }
                  />
                  <span className="text-xs text-muted-foreground">seats</span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-6 text-sm font-medium">Crowd level thresholds (% of seats occupied)</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            {(
              [
                { key: "moderate", label: "Moderate from", color: "text-moderate" },
                { key: "high", label: "High from", color: "text-high" },
                { key: "full", label: "Full from", color: "text-full" },
              ] as const
            ).map((t) => (
              <label key={t.key} className="text-sm">
                <span className={`font-medium ${t.color}`}>{t.label}</span>
                <span className="mt-2 flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={100}
                    className="duration-input w-24"
                    value={draft[t.key]}
                    onChange={(e) => setDraft({ ...draft, [t.key]: e.target.value })}
                  />
                  <span className="text-xs text-muted-foreground">%</span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">
            Below Moderate is Low. A mess is also Full whenever students are queueing.
          </p>
          {error && (
            <p className="mt-3 text-xs font-medium text-destructive" role="alert">
              {error}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={save}>
              <Save />
              Save changes
            </Button>
            <Button variant="ghost" onClick={() => setDraft(toDraft(settings))}>
              Discard
            </Button>
          </div>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="mb-2 text-lg font-bold">Demo data</h2>
        <div className="panel flex flex-wrap items-center justify-between gap-4 p-6">
          <p className="max-w-lg text-xs leading-6 text-muted-foreground">
            Clears kiosk scans, your feedback, crowd alerts and staff wastage entries saved in this
            browser. Settings and the menu are kept.
          </p>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline">
                <RotateCcw />
                Reset demo data
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Reset demo data?</AlertDialogTitle>
                <AlertDialogDescription>
                  Kiosk scans, your feedback, crowd alerts and staff wastage entries in this browser
                  will be removed. This can’t be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    resetDemoData();
                    toast.success("Demo data cleared");
                  }}
                >
                  Reset
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </section>

      <p className="mt-8 text-xs leading-6 text-muted-foreground" role="status">
        Institutional domain: {EMAIL_DOMAIN}
        <br />
        {storageError
          ? "Browser storage is unavailable. Changes apply to this session only."
          : "Prototype · simulated data · saved in this browser"}
      </p>
    </>
  );
}
