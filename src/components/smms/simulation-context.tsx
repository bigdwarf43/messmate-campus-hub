import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import type { MealName } from "@/data/menu-types";
import { messes } from "@/lib/smms-config";
import {
  ALERTS_KEY,
  DEFAULT_DURATIONS,
  DEFAULT_SETTINGS,
  DURATION_KEY,
  DEMO_START,
  DEMO_END,
  SCANS_KEY,
  SETTINGS_KEY,
  advanceDemo,
  alertAbove,
  atCampusMinute,
  campusDateKey,
  campusMinute,
  crowdBoard,
  makeScans,
  parseAlerts,
  parseDurations,
  parseScans,
  parseSettings,
  updateAlert,
  validThresholds,
  type CrowdAlert,
  type DiningDurations,
  type KioskScan,
  type MessId,
  type SimulationSettings,
} from "@/lib/simulation";

type ClockMode = "live" | "demo";
/** Kiosk scans kept in the browser (oldest dropped first). */
const MAX_SCANS = 600;

type ClockContext = {
  now: Date | null;
  mode: ClockMode;
  speed: number;
  durations: DiningDurations;
  settings: SimulationSettings;
  scans: readonly KioskScan[];
  alerts: readonly CrowdAlert[];
  board: ReturnType<typeof crowdBoard> | null;
  storageError: boolean;
  setMode: (mode: ClockMode) => void;
  setSpeed: (speed: number) => void;
  setDemoTime: (date: string, minute: number) => void;
  setDuration: (meal: MealName, value: number) => void;
  updateSettings: (settings: SimulationSettings) => boolean;
  addScans: (messId: MessId, count: number) => KioskScan[];
  setAlert: (messId: MessId, target: CrowdAlert["target"] | null) => void;
  resetSimulationData: () => void;
};
const Context = createContext<ClockContext | null>(null);

function readJson(key: string): unknown {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) : undefined;
}

function randomId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function notify(title: string, body: string) {
  toast.success(title, { description: body, duration: 8000 });
  try {
    if (typeof Notification !== "undefined" && Notification.permission === "granted")
      new Notification(title, { body });
  } catch {
    /* Some browsers only allow notifications from a service worker; the toast is enough. */
  }
}

export function SimulationProvider({ children }: { children: ReactNode }) {
  const [now, setNow] = useState<Date | null>(null);
  const [mode, updateMode] = useState<ClockMode>("live");
  const [speed, setSpeed] = useState(1);
  const [durations, setDurations] = useState<DiningDurations>({ ...DEFAULT_DURATIONS });
  const [settings, setSettings] = useState<SimulationSettings>(DEFAULT_SETTINGS);
  const [scans, setScans] = useState<KioskScan[]>([]);
  const [alerts, setAlerts] = useState<CrowdAlert[]>([]);
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    setNow(new Date());
    try {
      setDurations(parseDurations(readJson(DURATION_KEY)));
      setSettings(parseSettings(readJson(SETTINGS_KEY)));
      setScans(parseScans(readJson(SCANS_KEY)));
      setAlerts(parseAlerts(readJson(ALERTS_KEY)));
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

  const persist = (key: string, value: unknown) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  };

  const board = useMemo(
    () => (now ? crowdBoard(now, durations, scans, settings) : null),
    [now, durations, scans, settings],
  );

  // Crowd alerts: fire once when a mess drops to the target level, re-arm when it rises again.
  const alertsRef = useRef(alerts);
  alertsRef.current = alerts;
  useEffect(() => {
    if (!board || !alertsRef.current.length) return;
    let changed = false;
    const next = alertsRef.current.map((alert) => {
      const mess = board.find((m) => m.mess.id === alert.messId);
      const result = updateAlert(alert, mess?.level ?? "Closed");
      if (result.fire && mess)
        notify(
          `${mess.mess.name} is now ${mess.level}`,
          `${mess.available} seats available · est. wait ~${mess.estimatedWaitMinutes} min`,
        );
      if (result.alert.above !== alert.above) changed = true;
      return result.alert;
    });
    if (changed) {
      setAlerts(next);
      persist(ALERTS_KEY, next);
    }
  }, [board]);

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
    if (!Number.isInteger(value) || value < 5 || value > 45) return;
    const next = { ...durations, [meal]: value };
    setDurations(next);
    persist(DURATION_KEY, next);
  };
  const updateSettings = (next: SimulationSettings) => {
    const valid =
      validThresholds(next.thresholds) &&
      messes.every((m) => {
        const seats = next.capacities[m.id];
        return Number.isInteger(seats) && seats >= 1 && seats <= 5000;
      });
    if (!valid) return false;
    setSettings(next);
    persist(SETTINGS_KEY, next);
    return true;
  };
  const addScans = (messId: MessId, count: number) => {
    const timestamp = (now ?? new Date()).getTime();
    const created = makeScans(messId, timestamp, count, Math.random, randomId);
    const next = [...scans, ...created].slice(-MAX_SCANS);
    setScans(next);
    persist(SCANS_KEY, next);
    return created;
  };
  const setAlert = (messId: MessId, target: CrowdAlert["target"] | null) => {
    const others = alerts.filter((a) => a.messId !== messId);
    let next = others;
    if (target) {
      const level = board?.find((m) => m.mess.id === messId)?.level ?? "Closed";
      // Closed counts as "above" so the alert fires when the mess opens at the target level.
      next = [...others, { messId, target, above: alertAbove(level, target) ?? true }];
      try {
        if (typeof Notification !== "undefined" && Notification.permission === "default")
          void Notification.requestPermission();
      } catch {
        /* Notifications are optional. */
      }
    }
    setAlerts(next);
    persist(ALERTS_KEY, next);
  };
  const resetSimulationData = () => {
    setScans([]);
    setAlerts([]);
    try {
      localStorage.removeItem(SCANS_KEY);
      localStorage.removeItem(ALERTS_KEY);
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
        settings,
        scans,
        alerts,
        board,
        storageError,
        setMode,
        setSpeed,
        setDemoTime,
        setDuration,
        updateSettings,
        addScans,
        setAlert,
        resetSimulationData,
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
