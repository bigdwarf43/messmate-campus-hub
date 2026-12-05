import { meals, messes, getMealStatus } from "./smms-config";
import type { MealName } from "@/data/menu-types";
export type MessId = (typeof messes)[number]["id"];
export type DiningDurations = Record<MealName, number>;
export const DEFAULT_DURATIONS: DiningDurations = {
  Breakfast: 15,
  Lunch: 25,
  "Evening Snacks": 12,
  Dinner: 25,
};
export const DURATION_KEY = "smms.dining-durations";
export const EXPECTED_DINERS: Record<MealName, number> = {
  Breakfast: 700,
  Lunch: 1100,
  "Evening Snacks": 500,
  Dinner: 1050,
};
export const MESS_SHARES: Record<MessId, number> = { "phase-5": 0.45, j: 0.32, h: 0.23 };
export const DEMO_START = 360;
export const DEMO_END = 1350;
export type CrowdLevel = "Low" | "Moderate" | "High" | "Full" | "Closed";
// Entry-only scans are additive; Prompt 4 can supply these without changing the estimator.
export type ManualScan = { messId: MessId; timestamp: number; count?: number };
export function seededRandom(seed: string) {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++)
    state = Math.imul(state ^ seed.charCodeAt(i), 16777619) >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function campusDateKey(now: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export function campusMinute(now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const value = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return value("hour") * 60 + value("minute") + value("second") / 60;
}
export function atCampusMinute(date: string, minute: number) {
  return new Date(new Date(`${date}T00:00:00+05:30`).getTime() + minute * 60000);
}
export function timeMinutes(value: string) {
  const [h, m] = value.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}
export function dayFactor(now: Date, meal: MealName) {
  const day = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
  }).format(now);
  if (meal === "Breakfast" && (day === "Saturday" || day === "Sunday")) return 0.6;
  if (meal === "Lunch" && day === "Sunday") return 1.15;
  // Friday dinner is biryani night; weekend dinners are quieter as students eat out.
  if (meal === "Dinner" && day === "Friday") return 1.2;
  if (meal === "Dinner" && day === "Saturday") return 0.8;
  if (meal === "Dinner" && day === "Sunday") return 0.9;
  return 1;
}
// Share of the meal window that forms the arrival rush (standard deviation of the bell curve).
export const PEAK_SPREAD = 0.1;
// A small steady trickle of diners throughout the meal, on top of the rush.
export const BASE_FLOW = 0.06;
export function arrivalWeights(length: number, random: () => number) {
  return Array.from(
    { length },
    (_, minute) =>
      (BASE_FLOW +
        (1 - BASE_FLOW) *
          Math.exp(-0.5 * ((minute - length * 0.4) / (length * PEAK_SPREAD)) ** 2)) *
      (0.85 + random() * 0.3),
  );
}
export function generateArrivals(now: Date, messId: MessId, mealName: MealName) {
  const meal = meals.find((meal) => meal.name === mealName);
  const mess = messes.find((mess) => mess.id === messId);
  if (!meal || !mess) return [];
  const length = timeMinutes(meal.end) - timeMinutes(meal.start);
  const random = seededRandom(`${campusDateKey(now)}:${mess.name}:${mealName}`);
  const weights = arrivalWeights(length, random);
  // Allocate indivisible diners by largest remainder, preserving the campus total.
  const campusTotal = Math.round(EXPECTED_DINERS[mealName] * dayFactor(now, mealName));
  const split = messes.map((mess, index) => {
    const exact = campusTotal * MESS_SHARES[mess.id];
    return { id: mess.id, index, count: Math.floor(exact), fraction: exact - Math.floor(exact) };
  });
  const extra = campusTotal - split.reduce((sum, mess) => sum + mess.count, 0);
  const ranked = [...split].sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (const mess of ranked.slice(0, extra)) mess.count += 1;
  const target = split.find((mess) => mess.id === messId)?.count ?? 0;
  const sum = weights.reduce((a, b) => a + b, 0);
  const allocations = weights.map((weight) => (weight / sum) * target);
  const counts = allocations.map(Math.floor);
  const remaining = target - counts.reduce((a, b) => a + b, 0);
  const order = allocations
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (const entry of order.slice(0, remaining))
    counts[entry.index] = (counts[entry.index] ?? 0) + 1;
  return counts;
}
export function crowdLevel(
  occupied: number,
  capacity: number,
  queue: number,
  thresholds: CrowdThresholds = DEFAULT_THRESHOLDS,
): CrowdLevel {
  const ratio = occupied / capacity;
  if (queue > 0 || ratio >= thresholds.full / 100) return "Full";
  if (ratio >= thresholds.high / 100) return "High";
  if (ratio >= thresholds.moderate / 100) return "Moderate";
  return "Low";
}
export function occupancyFromRaw(
  raw: number,
  capacity: number,
  duration: number,
  thresholds: CrowdThresholds = DEFAULT_THRESHOLDS,
) {
  const safeRaw = Math.max(0, raw);
  const occupied = Math.min(safeRaw, capacity);
  const queue = Math.max(0, safeRaw - capacity);
  return {
    rawOccupancy: safeRaw,
    occupied,
    available: capacity - occupied,
    queue,
    estimatedWaitMinutes: queue === 0 ? 0 : Math.ceil((queue * duration) / capacity),
    percentage: (occupied / capacity) * 100,
    level: crowdLevel(occupied, capacity, queue, thresholds),
  };
}
export function estimateMess(
  now: Date,
  messId: MessId,
  durations: DiningDurations = DEFAULT_DURATIONS,
  scans: readonly ManualScan[] = [],
  settings: SimulationSettings = DEFAULT_SETTINGS,
) {
  const configuredMess = messes.find((mess) => mess.id === messId);
  if (!configuredMess) throw new Error("Unknown mess");
  const mess = { ...configuredMess, seats: settings.capacities[messId] };
  const status = getMealStatus(now);
  const empty = occupancyFromRaw(0, mess.seats, durations[status.meal.name], settings.thresholds);
  if (!status.serving)
    return {
      ...empty,
      mess,
      open: false,
      level: "Closed" as CrowdLevel,
      nextOpening: `${status.tomorrow ? "Tomorrow · " : ""}${status.meal.name} at ${status.meal.start}`,
    };
  const duration = durations[status.meal.name];
  const start = atCampusMinute(campusDateKey(now), timeMinutes(status.meal.start)).getTime();
  const from = now.getTime() - duration * 60000;
  const arrivals = generateArrivals(now, messId, status.meal.name);
  const raw = arrivals.reduce((sum, count, index) => {
    const timestamp = start + index * 60000;
    return sum + (timestamp > from && timestamp <= now.getTime() ? count : 0);
  }, 0);
  const manual = scans
    .filter(
      (scan) =>
        scan.messId === messId &&
        scan.timestamp > from &&
        scan.timestamp >= start &&
        scan.timestamp <= now.getTime(),
    )
    .reduce((sum, scan) => sum + Math.max(0, scan.count ?? 1), 0);
  return {
    ...occupancyFromRaw(raw + manual, mess.seats, duration, settings.thresholds),
    mess,
    open: true,
    nextOpening: "",
  };
}
export function crowdBoard(
  now: Date,
  durations: DiningDurations = DEFAULT_DURATIONS,
  scans: readonly ManualScan[] = [],
  settings: SimulationSettings = DEFAULT_SETTINGS,
) {
  return messes.map((mess) => {
    const current = estimateMess(now, mess.id, durations, scans, settings);
    const previous = estimateMess(
      new Date(now.getTime() - 5 * 60000),
      mess.id,
      durations,
      scans,
      settings,
    );
    return {
      ...current,
      trend:
        current.rawOccupancy > previous.rawOccupancy
          ? "Filling up"
          : current.rawOccupancy < previous.rawOccupancy
            ? "Emptying"
            : "Steady",
    };
  });
}
export function bestChoice(board: ReturnType<typeof crowdBoard>) {
  return board
    .filter((mess) => mess.open)
    .sort(
      (a, b) => a.estimatedWaitMinutes - b.estimatedWaitMinutes || a.percentage - b.percentage,
    )[0];
}
export function roundEstimate(count: number) {
  return Math.round(count / 5) * 5;
}
export function parseDurations(value: unknown): DiningDurations {
  const result = { ...DEFAULT_DURATIONS };
  if (typeof value !== "object" || value === null) return result;
  for (const meal of meals) {
    const candidate = meal.name in value ? Reflect.get(value, meal.name) : undefined;
    if (
      typeof candidate === "number" &&
      Number.isInteger(candidate) &&
      candidate >= 5 &&
      candidate <= 45
    )
      result[meal.name] = candidate;
  }
  return result;
}
// Wrap the showcase range to 06:00 on the next campus day, never outside the slider.
export function advanceDemo(now: Date, elapsedMilliseconds: number, speed: number) {
  let next = now.getTime() + Math.max(0, elapsedMilliseconds) * speed;
  let end = atCampusMinute(campusDateKey(now), DEMO_END).getTime();
  const overnight = (24 * 60 - DEMO_END + DEMO_START) * 60000;
  while (next > end) {
    next += overnight;
    end += 24 * 60 * 60000;
  }
  return new Date(next);
}
export function dateForWeekday(now: Date, index: number) {
  const key = campusDateKey(now);
  const weekday = new Date(`${key}T12:00:00Z`).getUTCDay();
  const mondayIndex = (weekday + 6) % 7;
  return campusDateKey(
    new Date(atCampusMinute(key, 720).getTime() + (index - mondayIndex) * 86400000),
  );
}

export type CrowdThresholds = { moderate: number; high: number; full: number };
export type SimulationSettings = {
  capacities: Record<MessId, number>;
  thresholds: CrowdThresholds;
};
export const DEFAULT_THRESHOLDS: CrowdThresholds = { moderate: 40, high: 75, full: 95 };
export const DEFAULT_SETTINGS: SimulationSettings = {
  capacities: { "phase-5": 350, j: 250, h: 200 },
  thresholds: DEFAULT_THRESHOLDS,
};
export const SCANS_KEY = "smms.kiosk-scans";
export const SETTINGS_KEY = "smms.simulation-settings";
export const ALERTS_KEY = "smms.crowd-alerts";
export const FEEDBACK_KEY = "smms.feedback";
export const CLOCK_KEY = "smms.demo-clock";
export const RESET_DATA_KEYS = [SCANS_KEY, FEEDBACK_KEY, ALERTS_KEY] as const;
export type KioskScan = ManualScan & { id: string; maskedId: string };
export type CrowdAlert = { messId: MessId; target: "Low" | "Moderate"; above: boolean };
export function validThresholds(value: CrowdThresholds) {
  return (
    [value.moderate, value.high, value.full].every((v) => Number.isFinite(v)) &&
    value.moderate > 0 &&
    value.moderate < value.high &&
    value.high < value.full &&
    value.full <= 100
  );
}
export function parseSettings(value: unknown): SimulationSettings {
  const result: SimulationSettings = {
    capacities: { ...DEFAULT_SETTINGS.capacities },
    thresholds: { ...DEFAULT_THRESHOLDS },
  };
  if (typeof value !== "object" || !value) return result;
  const capacities = Reflect.get(value, "capacities");
  if (typeof capacities === "object" && capacities)
    for (const mess of messes) {
      const v = Reflect.get(capacities, mess.id);
      if (typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5000)
        result.capacities[mess.id] = v;
    }
  const thresholds = Reflect.get(value, "thresholds");
  if (typeof thresholds === "object" && thresholds) {
    const m = Reflect.get(thresholds, "moderate"),
      h = Reflect.get(thresholds, "high"),
      f = Reflect.get(thresholds, "full");
    if (
      typeof m === "number" &&
      typeof h === "number" &&
      typeof f === "number" &&
      validThresholds({ moderate: m, high: h, full: f })
    )
      result.thresholds = { moderate: m, high: h, full: f };
  }
  return result;
}
export function makeScans(
  messId: MessId,
  timestamp: number,
  count: number,
  random: () => number,
  id: () => string,
): KioskScan[] {
  return Array.from({ length: count }, () => ({
    messId,
    timestamp,
    id: id(),
    maskedId: `IIMK-2025-••${Math.floor(random() * 100)
      .toString()
      .padStart(2, "0")}`,
  }));
}
export function parseScans(value: unknown): KioskScan[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((v: unknown) => {
    if (typeof v !== "object" || !v) return [];
    const messId = Reflect.get(v, "messId"),
      timestamp = Reflect.get(v, "timestamp"),
      id = Reflect.get(v, "id"),
      maskedId = Reflect.get(v, "maskedId");
    if (
      !messes.some((m) => m.id === messId) ||
      typeof timestamp !== "number" ||
      !Number.isFinite(timestamp) ||
      typeof id !== "string" ||
      typeof maskedId !== "string" ||
      !/^IIMK-2025-••\d{2}$/.test(maskedId)
    )
      return [];
    return [{ messId: messId as MessId, timestamp, id, maskedId }];
  });
}
export function alertAbove(level: CrowdLevel, target: CrowdAlert["target"]) {
  if (level === "Closed") return null;
  const ranks = { Low: 0, Moderate: 1, High: 2, Full: 3 };
  return ranks[level] > ranks[target];
}
export function updateAlert(alert: CrowdAlert, level: CrowdLevel) {
  const above = alertAbove(level, alert.target);
  if (above === null) return { alert, fire: false };
  return { alert: { ...alert, above }, fire: alert.above && !above };
}
export function parseAlerts(value: unknown): CrowdAlert[] {
  if (!Array.isArray(value)) return [];
  const result: CrowdAlert[] = [];
  for (const v of value) {
    if (typeof v !== "object" || !v) continue;
    const messId = Reflect.get(v, "messId"),
      target = Reflect.get(v, "target"),
      above = Reflect.get(v, "above");
    if (
      messes.some((m) => m.id === messId) &&
      (target === "Low" || target === "Moderate") &&
      typeof above === "boolean" &&
      !result.some((a) => a.messId === messId)
    )
      result.push({ messId: messId as MessId, target, above });
  }
  return result;
}
