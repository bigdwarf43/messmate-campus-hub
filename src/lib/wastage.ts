import type { MealName, MenuData } from "@/data/menu-types";
import { meals, messes } from "./smms-config";
import { seededRandom, type MessId } from "./simulation";
import { expectedDiners, shiftDate, weekdayIndex, type HistoryDay } from "./insights";
import { dayName, dishAppeal, mealRating, dishScores, type FeedbackEntry } from "./feedback";

export const WASTAGE_DAYS = 14;
export const WASTAGE_LOG_KEY = "smms.wastage-logs";
export const KG_PER_DINER: Record<MealName, number> = {
  Breakfast: 0.3,
  Lunch: 0.45,
  "Evening Snacks": 0.15,
  Dinner: 0.45,
};
/** Safety buffer added on top of forecast consumption. */
export const PREP_BUFFER = 0.05;
/** A dish needs a recipe or portion review when it is often wasted AND poorly rated. */
export const REVIEW_WASTE_PERCENT = 17;
export const REVIEW_RATING = 3.2;
const NON_DISHES = new Set(["tea", "coffee", "tea-coffee-milk", "pickle", "bread-butter-jam"]);

export type WastageRecord = {
  date: string;
  meal: MealName;
  messId: MessId;
  diners: number;
  prepared: number;
  consumed: number;
  wasted: number;
  source: "simulated" | "staff";
};
export type StaffLog = {
  date: string;
  meal: MealName;
  messId: MessId;
  prepared: number;
  wasted: number;
  createdAt: number;
};

const round1 = (value: number) => Math.round(value * 10) / 10;

/** Waste share of prepared food: usually 8–18%, higher when the meal was rated poorly. */
export function wasteShare(random: number, rating: number | null) {
  const penalty = Math.max(0, 3.6 - (rating ?? 3.8)) * 0.05;
  return Math.min(0.25, 0.08 + random * 0.06 + penalty);
}

export function simulateWastage(
  history: readonly HistoryDay[],
  feedback: readonly FeedbackEntry[],
  logs: readonly StaffLog[] = [],
  days = WASTAGE_DAYS,
): WastageRecord[] {
  const records: WastageRecord[] = [];
  const recent = [...history].sort((a, b) => b.date.localeCompare(a.date)).slice(0, days);
  for (const day of recent)
    for (const meal of meals)
      for (const mess of messes) {
        const diners = day.diners[mess.id][meal.name];
        const prepared = round1(diners * KG_PER_DINER[meal.name]);
        const random = seededRandom(`waste:${day.date}:${meal.name}:${mess.id}`)();
        const share = wasteShare(random, mealRating(feedback, day.date, meal.name, mess.id));
        const wasted = round1(prepared * share);
        records.push({
          date: day.date,
          meal: meal.name,
          messId: mess.id,
          diners,
          prepared,
          wasted,
          consumed: round1(prepared - wasted),
          source: "simulated",
        });
      }
  return applyStaffLogs(records, logs, history);
}

/** Staff entries replace the simulated record for the same date, meal and mess. */
export function applyStaffLogs(
  records: readonly WastageRecord[],
  logs: readonly StaffLog[],
  history: readonly HistoryDay[] = [],
): WastageRecord[] {
  const result = [...records];
  const latest = new Map<string, StaffLog>();
  for (const log of [...logs].sort((a, b) => a.createdAt - b.createdAt))
    latest.set(`${log.date}|${log.meal}|${log.messId}`, log);
  for (const log of latest.values()) {
    const index = result.findIndex(
      (r) => r.date === log.date && r.meal === log.meal && r.messId === log.messId,
    );
    const historyDiners = history.find((d) => d.date === log.date)?.diners[log.messId][log.meal];
    const weekday = weekdayIndex(log.date);
    const diners =
      index >= 0
        ? (result[index]?.diners ?? 0)
        : (historyDiners ?? Math.round(expectedDiners(history, weekday, log.meal, log.messId)));
    const record: WastageRecord = {
      date: log.date,
      meal: log.meal,
      messId: log.messId,
      diners,
      prepared: round1(log.prepared),
      wasted: round1(log.wasted),
      consumed: round1(log.prepared - log.wasted),
      source: "staff",
    };
    if (index >= 0) result[index] = record;
    else result.push(record);
  }
  return result;
}

export type WastageFilter = { meal: MealName | "all"; messId: MessId | "all" };
export function filterRecords(records: readonly WastageRecord[], filter: WastageFilter) {
  return records.filter(
    (r) =>
      (filter.meal === "all" || r.meal === filter.meal) &&
      (filter.messId === "all" || r.messId === filter.messId),
  );
}

function totals(records: readonly WastageRecord[]) {
  return records.reduce(
    (t, r) => ({
      prepared: t.prepared + r.prepared,
      consumed: t.consumed + r.consumed,
      wasted: t.wasted + r.wasted,
      diners: t.diners + r.diners,
    }),
    { prepared: 0, consumed: 0, wasted: 0, diners: 0 },
  );
}

/** This week (last 7 days incl. today) vs the previous 7 days. */
export function wastageKpis(records: readonly WastageRecord[], todayKey: string) {
  const thisFrom = shiftDate(todayKey, -6);
  const lastFrom = shiftDate(todayKey, -13);
  const lastTo = shiftDate(todayKey, -7);
  const current = totals(records.filter((r) => r.date >= thisFrom && r.date <= todayKey));
  const previous = totals(records.filter((r) => r.date >= lastFrom && r.date <= lastTo));
  const perDiner = (t: typeof current) => (t.diners ? (t.wasted * 1000) / t.diners : 0);
  const share = (t: typeof current) => (t.prepared ? (t.wasted / t.prepared) * 100 : 0);
  const change = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0);
  return {
    wastedKg: current.wasted,
    perDinerGrams: perDiner(current),
    wastePercent: share(current),
    wastedChange: change(current.wasted, previous.wasted),
    perDinerChange: change(perDiner(current), perDiner(previous)),
    percentChange: share(current) - share(previous),
    previousWastedKg: previous.wasted,
  };
}

export function dailySeries(records: readonly WastageRecord[]) {
  const byDate = new Map<string, { consumed: number; wasted: number }>();
  for (const r of records) {
    const day = byDate.get(r.date) ?? { consumed: 0, wasted: 0 };
    day.consumed += r.consumed;
    day.wasted += r.wasted;
    byDate.set(r.date, day);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({ date, consumed: round1(v.consumed), wasted: round1(v.wasted) }));
}

export type DishWaste = {
  id: string;
  name: string;
  servings: number;
  wastePercent: number;
  rating: number;
  review: boolean;
};

/**
 * Estimated waste per dish: the meal's waste share, scaled by how much students like the dish
 * (from feedback taps and a stable per-dish appeal).
 */
export function dishWaste(
  records: readonly WastageRecord[],
  feedback: readonly FeedbackEntry[],
  menu: MenuData,
): DishWaste[] {
  const scores = new Map(dishScores(feedback, menu, 1).all.map((s) => [s.id, s.score]));
  const mealShares = new Map<string, { date: string; meal: MealName; share: number }>();
  for (const r of records) {
    const key = `${r.date}|${r.meal}`;
    const entry = mealShares.get(key) ?? { date: r.date, meal: r.meal, share: 0 };
    mealShares.set(key, entry);
  }
  for (const entry of mealShares.values()) {
    const matching = records.filter((r) => r.date === entry.date && r.meal === entry.meal);
    const prepared = matching.reduce((a, r) => a + r.prepared, 0);
    entry.share = prepared ? matching.reduce((a, r) => a + r.wasted, 0) / prepared : 0;
  }
  const dishes = new Map<string, { shares: number[]; ratings: number[] }>();
  for (const entry of mealShares.values()) {
    const ids = menu.schedule[dayName(entry.date)][entry.meal].filter((id) => !NON_DISHES.has(id));
    const rating = mealRating(feedback, entry.date, entry.meal);
    for (const id of ids) {
      const appeal = dishAppeal(id);
      const score = scores.get(id) ?? 0;
      const noise = seededRandom(`dish-waste:${entry.date}:${entry.meal}:${id}`)() * 0.04 - 0.02;
      const share = Math.max(0.01, entry.share * (0.55 + (1 - appeal) * 0.9 - score * 0.2) + noise);
      const dish = dishes.get(id) ?? { shares: [], ratings: [] };
      dish.shares.push(share);
      if (rating !== null) dish.ratings.push(rating + score * 0.6 + (appeal - 0.5) * 0.8);
      dishes.set(id, dish);
    }
  }
  const result: DishWaste[] = [];
  for (const [id, d] of dishes) {
    const name = menu.items.find((item) => item.id === id)?.name;
    if (!name) continue;
    const wastePercent = (d.shares.reduce((a, b) => a + b, 0) / d.shares.length) * 100;
    const rating = d.ratings.length
      ? Math.max(1, Math.min(5, d.ratings.reduce((a, b) => a + b, 0) / d.ratings.length))
      : 3.5;
    result.push({
      id,
      name,
      servings: d.shares.length,
      wastePercent,
      rating,
      review: wastePercent >= REVIEW_WASTE_PERCENT && rating < REVIEW_RATING,
    });
  }
  return result.sort((a, b) => b.wastePercent - a.wastePercent);
}

export type PrepSuggestion = {
  meal: MealName;
  expectedDiners: number;
  perDinerKg: number;
  usualKg: number;
  suggestedKg: number;
  savedKg: number;
  lowRated: string[];
  byMess: { messId: MessId; name: string; suggestedKg: number }[];
};

/** Tomorrow's prep: expected diners × recent consumption per diner (+ buffer), per meal. */
export function prepSuggestions(
  records: readonly WastageRecord[],
  history: readonly HistoryDay[],
  dishes: readonly DishWaste[],
  menu: MenuData,
  todayKey: string,
): PrepSuggestion[] {
  const tomorrow = shiftDate(todayKey, 1);
  const weekday = weekdayIndex(tomorrow);
  const flagged = new Map(dishes.filter((d) => d.review).map((d) => [d.id, d.name]));
  return meals.map((meal) => {
    const matching = records.filter((r) => r.meal === meal.name);
    const consumed = matching.reduce((a, r) => a + r.consumed, 0);
    const diners = matching.reduce((a, r) => a + r.diners, 0);
    const perDinerKg = diners ? consumed / diners : KG_PER_DINER[meal.name] * 0.88;
    const expected = expectedDiners(history, weekday, meal.name);
    const lowRated = menu.schedule[dayName(tomorrow)][meal.name]
      .filter((id) => flagged.has(id))
      .map((id) => flagged.get(id) ?? id);
    const ratingAdjustment = 1 - 0.02 * Math.min(3, lowRated.length);
    const suggested = expected * perDinerKg * (1 + PREP_BUFFER) * ratingAdjustment;
    const usual = expected * KG_PER_DINER[meal.name];
    const byMess = messes.map((mess) => {
      const share = expectedDiners(history, weekday, meal.name, mess.id) / (expected || 1);
      return { messId: mess.id, name: mess.name, suggestedKg: round1(suggested * share) };
    });
    return {
      meal: meal.name,
      expectedDiners: Math.round(expected),
      perDinerKg,
      usualKg: round1(usual),
      suggestedKg: round1(suggested),
      savedKg: round1(Math.max(0, usual - suggested)),
      lowRated,
      byMess,
    };
  });
}

export type LogCheck = { ok: true; log: StaffLog } | { ok: false; reason: string };
export function validateStaffLog(
  input: { date: string; meal: string; messId: string; prepared: string; wasted: string },
  todayKey: string,
  nowMs: number,
): LogCheck {
  const earliest = shiftDate(todayKey, -(WASTAGE_DAYS - 1));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || input.date < earliest || input.date > todayKey)
    return { ok: false, reason: "Choose a date within the last 14 days." };
  const meal = meals.find((m) => m.name === input.meal);
  if (!meal) return { ok: false, reason: "Choose a meal." };
  const mess = messes.find((m) => m.id === input.messId);
  if (!mess) return { ok: false, reason: "Choose a mess." };
  const prepared = Number(input.prepared);
  const wasted = Number(input.wasted);
  if (
    input.prepared.trim() === "" ||
    !Number.isFinite(prepared) ||
    prepared <= 0 ||
    prepared > 2000
  )
    return { ok: false, reason: "Prepared quantity must be between 0 and 2,000 kg." };
  if (input.wasted.trim() === "" || !Number.isFinite(wasted) || wasted < 0)
    return { ok: false, reason: "Wasted quantity must be 0 kg or more." };
  if (wasted > prepared)
    return { ok: false, reason: "Wasted quantity can't be more than what was prepared." };
  return {
    ok: true,
    log: { date: input.date, meal: meal.name, messId: mess.id, prepared, wasted, createdAt: nowMs },
  };
}

export function parseStaffLogs(value: unknown): StaffLog[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((v: unknown) => {
    if (typeof v !== "object" || v === null) return [];
    const date = Reflect.get(v, "date");
    const meal = Reflect.get(v, "meal");
    const messId = Reflect.get(v, "messId");
    const prepared = Reflect.get(v, "prepared");
    const wasted = Reflect.get(v, "wasted");
    const createdAt = Reflect.get(v, "createdAt");
    if (
      typeof date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !meals.some((m) => m.name === meal) ||
      !messes.some((m) => m.id === messId) ||
      typeof prepared !== "number" ||
      typeof wasted !== "number" ||
      typeof createdAt !== "number" ||
      !(prepared > 0) ||
      wasted < 0 ||
      wasted > prepared
    )
      return [];
    return [
      { date, meal: meal as MealName, messId: messId as MessId, prepared, wasted, createdAt },
    ];
  });
}
