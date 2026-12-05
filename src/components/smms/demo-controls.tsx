import { useState } from "react";
import { SlidersHorizontal, Clock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { useSimulation } from "./simulation-context";
import {
  campusDateKey,
  campusMinute,
  dateForWeekday,
  DEMO_START,
  DEMO_END,
} from "@/lib/simulation";
import { days } from "@/lib/menu";
export function ClockLabel() {
  const { now, mode, speed } = useSimulation();
  return (
    <span className="clock-label">
      <Clock size={13} />
      {mode === "live" ? "Live time" : `Demo time · ${speed}×`}
      <strong>
        {now?.toLocaleTimeString("en-GB", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
        }) ?? "–:–"}
      </strong>{" "}
      IST
    </span>
  );
}
export function DemoControls() {
  const { now, mode, speed, setMode, setSpeed, setDemoTime } = useSimulation();
  const [open, setOpen] = useState(false);
  if (!now) return null;
  const date = campusDateKey(now);
  const minute = Math.floor(campusMinute(now));
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
  }).format(now);
  // Occupancy peaks about half a dining duration after the arrival rush (40% into each meal).
  const presets = [
    { name: "Breakfast rush", minute: 547 },
    { name: "Lunch peak", minute: 840 },
    { name: "Dinner peak", minute: 1260 },
    { name: "Quiet time", minute: 660 },
  ];
  return (
    <div className="demo-floating">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button className="h-11 shadow-lg">
            <SlidersHorizontal />
            Demo controls
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" side="top" sideOffset={12} className="demo-panel">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Demo controls</h2>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setOpen(false)}
              aria-label="Close demo controls"
            >
              <X />
            </Button>
          </div>
          <div
            className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-muted p-1"
            role="group"
            aria-label="Clock mode"
          >
            {(["live", "demo"] as const).map((value) => (
              <Button
                key={value}
                variant={mode === value ? "default" : "ghost"}
                size="sm"
                aria-pressed={mode === value}
                onClick={() => setMode(value)}
              >
                {value === "live" ? "Live time" : "Demo time"}
              </Button>
            ))}
          </div>
          <div className="my-4">
            <ClockLabel />
          </div>
          {mode === "demo" && (
            <>
              <label className="mb-2 block text-xs font-semibold" htmlFor="demo-day">
                Day
              </label>
              <select
                id="demo-day"
                className="form-input h-10"
                value={weekday}
                onChange={(e) =>
                  setDemoTime(
                    dateForWeekday(
                      now,
                      Math.max(
                        0,
                        days.findIndex((day) => day === e.target.value),
                      ),
                    ),
                    minute,
                  )
                }
              >
                {days.map((day) => (
                  <option key={day}>{day}</option>
                ))}
              </select>
              <div className="mt-4 flex justify-between text-xs">
                <label htmlFor="demo-time" className="font-semibold">
                  Time
                </label>
                <span className="text-muted-foreground">06:00 – 22:30</span>
              </div>
              <input
                id="demo-time"
                type="range"
                min={DEMO_START}
                max={DEMO_END}
                step={1}
                value={minute}
                onChange={(e) => setDemoTime(date, Number(e.target.value))}
                className="demo-slider mt-3"
                aria-valuetext={now.toLocaleTimeString("en-GB", {
                  timeZone: "Asia/Kolkata",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              />
              <p className="mt-4 mb-2 text-xs font-semibold">Speed</p>
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Simulation speed">
                {[1, 10, 60].map((value) => (
                  <Button
                    key={value}
                    variant={speed === value ? "secondary" : "outline"}
                    size="sm"
                    aria-pressed={speed === value}
                    onClick={() => setSpeed(value)}
                  >
                    {value}×
                  </Button>
                ))}
              </div>
            </>
          )}
          <p className="mt-5 mb-2 text-xs font-semibold">Jump to a moment</p>
          <div className="grid grid-cols-2 gap-2">
            {presets.map((preset) => (
              <Button
                key={preset.name}
                variant="outline"
                size="sm"
                onClick={() => {
                  setSpeed(1);
                  setDemoTime(date, preset.minute);
                }}
              >
                {preset.name}
              </Button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
