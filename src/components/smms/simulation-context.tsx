import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { MealName } from "@/data/menu-types";
import {
  DEFAULT_DURATIONS,
  DURATION_KEY,
  DEMO_START,
  DEMO_END,
  parseDurations,
  advanceDemo,
  atCampusMinute,
  campusDateKey,
  campusMinute,
  type DiningDurations,
} from "@/lib/simulation";
type ClockMode = "live" | "demo";
type ClockContext = {
  now: Date | null;
  mode: ClockMode;
  speed: number;
  durations: DiningDurations;
  storageError: boolean;
  setMode: (mode: ClockMode) => void;
  setSpeed: (speed: number) => void;
  setDemoTime: (date: string, minute: number) => void;
  setDuration: (meal: MealName, value: number) => void;
};
const Context = createContext<ClockContext | null>(null);
export function SimulationProvider({ children }: { children: ReactNode }) {
  const [now, setNow] = useState<Date | null>(null);
  const [mode, updateMode] = useState<ClockMode>("live");
  const [speed, setSpeed] = useState(1);
  const [durations, setDurations] = useState<DiningDurations>({ ...DEFAULT_DURATIONS });
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    setNow(new Date());
    try {
      const raw = localStorage.getItem(DURATION_KEY);
      if (raw) setDurations(parseDurations(JSON.parse(raw)));
    } catch {
      setStorageError(true);
    }
  }, []);
  useEffect(() => {
    let previous = Date.now();
    const timer = setInterval(() => {
      const current = Date.now();
      const elapsed = current - previous;
      previous = current;
      setNow((now) =>
        mode === "live"
          ? new Date(current)
          : now
            ? advanceDemo(now, elapsed, speed)
            : new Date(current),
      );
    }, 3000);
    return () => clearInterval(timer);
  }, [mode, speed]);
  const setMode = (mode: ClockMode) => {
    updateMode(mode);
    if (mode === "live") {
      setSpeed(1);
      setNow(new Date());
    } else
      setNow((now) => {
        const current = now ?? new Date();
        return atCampusMinute(
          campusDateKey(current),
          Math.max(DEMO_START, Math.min(DEMO_END, campusMinute(current))),
        );
      });
  };
  const setDemoTime = (date: string, minute: number) => {
    updateMode("demo");
    setNow(atCampusMinute(date, Math.max(DEMO_START, Math.min(DEMO_END, minute))));
  };
  const setDuration = (meal: MealName, value: number) => {
    if (!Number.isInteger(value) || value < 1 || value > 120) return;
    const next = { ...durations, [meal]: value };
    setDurations(next);
    try {
      localStorage.setItem(DURATION_KEY, JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  };
  return (
    <Context.Provider
      value={{
        now,
        mode,
        speed,
        durations,
        storageError,
        setMode,
        setSpeed,
        setDemoTime,
        setDuration,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useSimulation() {
  const value = useContext(Context);
  if (!value) throw new Error("SimulationProvider required");
  return value;
}
