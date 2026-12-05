import { useEffect, useState } from "react";
import { CheckCircle2, CreditCard, Info, ScanLine, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { messes } from "@/lib/smms-config";
import { roundEstimate, type KioskScan, type MessId } from "@/lib/simulation";
import { useSimulation } from "./simulation-context";
import { ClockLabel } from "./demo-controls";

const GROUP_SIZE = 20;

function scanTime(timestamp: number) {
  return new Date(timestamp).toLocaleTimeString("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function KioskPage() {
  const { board, scans, addScans } = useSimulation();
  const [messId, setMessId] = useState<MessId>("phase-5");
  const [flash, setFlash] = useState<{ text: string; key: number } | null>(null);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 1400);
    return () => clearTimeout(timer);
  }, [flash]);

  const selected = board?.find((m) => m.mess.id === messId);
  const recent = [...scans].reverse().slice(0, 15);

  const tap = (count: number) => {
    const created: KioskScan[] = addScans(messId, count);
    const name = messes.find((m) => m.id === messId)?.name ?? "Mess";
    setFlash({
      key: Date.now(),
      text:
        count === 1
          ? `${created[0]?.maskedId ?? "Card"} · Welcome to ${name}`
          : `${count} students entered ${name}`,
    });
  };

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Scanner Kiosk</h1>
          <p className="mt-3 text-sm text-muted-foreground">At the entrance, ready for mealtime.</p>
        </div>
        <ClockLabel />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <section className="panel p-6" aria-label="ID card reader">
          <p className="text-xs font-semibold text-muted-foreground">MESS ENTRANCE</p>
          <div
            className="mt-3 grid grid-cols-3 gap-1 rounded-lg bg-muted p-1"
            role="group"
            aria-label="Choose mess"
          >
            {messes.map((mess) => (
              <Button
                key={mess.id}
                size="sm"
                variant={messId === mess.id ? "default" : "ghost"}
                aria-pressed={messId === mess.id}
                onClick={() => setMessId(mess.id)}
              >
                {mess.name}
              </Button>
            ))}
          </div>

          <button
            type="button"
            className={`card-reader mt-6 ${flash ? "card-reader-success" : ""}`}
            onClick={() => tap(1)}
            aria-label={`Tap ID card at ${messes.find((m) => m.id === messId)?.name}`}
          >
            <span className="card-reader-screen" aria-hidden="true">
              {flash ? (
                <CheckCircle2 size={40} key={flash.key} className="reader-pop" />
              ) : (
                <CreditCard size={40} />
              )}
            </span>
            <span className="mt-4 block text-lg font-bold">
              {flash ? "Entry recorded" : "Tap ID card"}
            </span>
            <span className="mt-1 block text-xs opacity-80">
              {flash ? flash.text : "Hold the student ID card near the reader"}
            </span>
          </button>
          <p className="sr-only" role="status" aria-live="polite">
            {flash?.text ?? ""}
          </p>

          <Button variant="outline" className="mt-4 w-full" onClick={() => tap(GROUP_SIZE)}>
            <Users />
            Simulate group arrival ({GROUP_SIZE} students)
          </Button>

          {selected && (
            <div className="mt-6 rounded-xl bg-secondary p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{selected.mess.name} right now</span>
                <span className={`crowd-badge crowd-${selected.level.toLowerCase()}`}>
                  <span />
                  {selected.level}
                </span>
              </div>
              {selected.open ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  ~{roundEstimate(selected.occupied)} / {selected.mess.seats} occupied ·{" "}
                  {selected.available} seats free
                  {selected.queue > 0 ? ` · ~${roundEstimate(selected.queue)} waiting` : ""}
                </p>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">
                  Closed now. Scans count once the next meal opens: {selected.nextOpening}. Use Demo
                  controls to jump to a meal time.
                </p>
              )}
            </div>
          )}
        </section>

        <section className="panel p-6" aria-label="Live scan log">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <ScanLine size={18} className="text-primary" />
              Live scan log
            </h2>
            <span className="text-[11px] text-muted-foreground">Last 15 scans</span>
          </div>
          {recent.length ? (
            <ol className="mt-4 divide-y text-xs">
              {recent.map((scan) => (
                <li
                  key={scan.id}
                  className="scan-row flex items-center justify-between gap-3 py-2.5"
                >
                  <span className="font-mono tabular-nums text-muted-foreground">
                    {scanTime(scan.timestamp)}
                  </span>
                  <span className="flex-1 truncate font-medium">
                    {messes.find((m) => m.id === scan.messId)?.name}
                  </span>
                  <span className="font-mono">{scan.maskedId}</span>
                </li>
              ))}
            </ol>
          ) : (
            <div className="py-12 text-center">
              <CreditCard className="mx-auto text-muted-foreground" />
              <p className="mt-3 text-sm text-muted-foreground">
                No scans yet. Tap a card to start.
              </p>
            </div>
          )}
          <p className="mt-4 text-[11px] text-muted-foreground">
            Times shown in IST · Scans count towards occupancy for the average dining duration, then
            expire.
          </p>
        </section>
      </div>

      <div className="mt-6 flex items-start gap-3 rounded-xl border bg-card p-4 text-xs leading-5 text-muted-foreground">
        <Info size={16} className="mt-0.5 shrink-0 text-primary" />
        In production, this page is replaced by the existing ID card scanning machines sending entry
        events to the system.
      </div>
    </>
  );
}
