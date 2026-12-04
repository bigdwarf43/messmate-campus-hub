import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ArrowDownRight, Minus, Info, Sparkles, Clock, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { crowdBoard, bestChoice, roundEstimate } from "@/lib/simulation";
import { useSimulation } from "./simulation-context";
import { ClockLabel } from "./demo-controls";
function useAnimatedNumber(value: number) {
  const [display, setDisplay] = useState(value);
  const previous = useRef(value);
  useEffect(() => {
    const startValue = previous.current;
    previous.current = value;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(value);
      return;
    }
    let frame = 0;
    let start: number | null = null;
    const animate = (time: number) => {
      if (start === null) start = time;
      const progress = Math.min(1, (time - start) / 600);
      setDisplay(startValue + (value - startValue) * (1 - (1 - progress) ** 3));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return display;
}
function MessCard({ data }: { data: ReturnType<typeof crowdBoard>[number] }) {
  const percentage = useAnimatedNumber(data.percentage);
  const occupied = useAnimatedNumber(data.occupied);
  const available = useAnimatedNumber(data.available);
  const wait = useAnimatedNumber(data.estimatedWaitMinutes);
  const Trend =
    data.trend === "Filling up" ? ArrowUpRight : data.trend === "Emptying" ? ArrowDownRight : Minus;
  return (
    <article
      className={`panel crowd-card crowd-${data.level.toLowerCase()}`}
      aria-label={data.mess.name}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold">{data.mess.name}</h3>
        <span className="crowd-badge">
          <span />
          {data.level}
        </span>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">{data.mess.location}</p>
      <div
        className="crowd-gauge"
        role="meter"
        aria-label={`${data.mess.name} percentage full`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(data.percentage)}
      >
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="50" className="gauge-track" />
          <circle
            cx="60"
            cy="60"
            r="50"
            className="gauge-fill"
            strokeDasharray={`${(percentage / 100) * 314.159} 314.159`}
            transform="rotate(-90 60 60)"
          />
        </svg>
        <div className="gauge-caption">
          <strong>{data.open ? `${Math.round(percentage)}%` : "—"}</strong>
          <span>{data.open ? "full" : "Closed"}</span>
        </div>
      </div>
      {data.open ? (
        <>
          <p className="text-center text-xs text-muted-foreground">
            Occupied{" "}
            <strong className="font-medium text-foreground">
              ~{roundEstimate(occupied)} / {data.mess.seats}
            </strong>
          </p>
          <div className="mt-5 flex items-center justify-between gap-2 border-t pt-4">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Users size={14} />
              Available
            </span>
            <strong className="text-sm font-semibold text-primary">
              {Math.round(available)} seats
            </strong>
          </div>
          <div className="mt-3 flex justify-between text-xs">
            <span className="text-muted-foreground">Est. wait</span>
            <strong className="font-medium">~{Math.round(wait)} min</strong>
          </div>
          {data.queue > 0 && (
            <p className="mt-2 text-right text-[11px] text-full">
              ~{roundEstimate(data.queue)} in queue
            </p>
          )}
          <div className="mt-4 flex items-center gap-1 text-[11px] text-muted-foreground">
            <Trend size={14} />
            {data.trend}
            <span className="ml-auto text-[10px]">vs 5 min ago</span>
          </div>
        </>
      ) : (
        <div className="min-h-28 text-center">
          <p className="text-xs text-muted-foreground">Next opening</p>
          <p className="mt-2 text-sm font-medium text-primary">{data.nextOpening}</p>
        </div>
      )}
    </article>
  );
}
export function CrowdBoard() {
  const { now, durations } = useSimulation();
  if (!now) return null;
  const board = crowdBoard(now, durations);
  const best = bestChoice(board);
  return (
    <section className="mt-8" aria-label="Live crowd board">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-bold">Live crowd board</h2>
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="How occupancy is estimated">
                  <Info className="text-muted-foreground" />
                </Button>
              </TooltipTrigger>
              <TooltipContent className="max-w-72 text-xs leading-6">
                Mess ID card scanners record students entering, but not leaving. Occupancy is
                estimated from recent entries and the adjustable average dining duration.
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <ClockLabel />
      </div>
      <div className="best-choice mb-5">
        <Sparkles size={22} className="shrink-0 text-primary" />
        <div>
          <p className="text-[10px] font-semibold text-primary">BEST CHOICE RIGHT NOW</p>
          <p className="mt-1 text-sm font-semibold">
            {best
              ? `Head to ${best.mess.name}: ${best.level} crowd, ${best.estimatedWaitMinutes === 0 ? "no wait" : `~${best.estimatedWaitMinutes} min wait`}`
              : `All messes are closed. Next: ${board[0]?.nextOpening ?? "Breakfast at 07:30"}.`}
          </p>
        </div>
      </div>
      <div className="crowd-grid">
        {board.map((data) => (
          <MessCard key={data.mess.id} data={data} />
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Clock size={12} />
          Last updated{" "}
          {now.toLocaleTimeString("en-GB", {
            timeZone: "Asia/Kolkata",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })}{" "}
          IST
        </span>
        <span>Simulated data · Occupancy is an estimate</span>
      </div>
    </section>
  );
}
