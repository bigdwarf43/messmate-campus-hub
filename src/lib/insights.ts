import type { MealName } from "@/data/menu-types";
import { meals, messes } from "./smms-config";
import {
  DEFAULT_DURATIONS,
  DEFAULT_SETTINGS,
  atCampusMinute,
  campusDateKey,
  crowdLevel,
  generateArrivals,
  timeMinutes,
  type CrowdLevel,
  type DiningDurations,
  type MessId,
  type SimulationSettings,
} from "./simulation";

export const SLOT_MINUTES = 15;
export const HISTORY_WEEKS = 4;
export const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;
export type MessFilter = MessId | "all";

export type Slot = { meal: MealName; start: number; end: number; label: string };
export type SlotStat = { occupied: number; queue: number; capacity: number };
export type HistoryDay = {
  date: string;
  weekday: number;
  /** Occupancy per mess, one entry per slot (same order as mealSlots()). */
  slots: Record<MessId, SlotStat[]>;
  /** Total diners per mess per meal. */
  diners: Record<MessId, Record<MealName, number>>;
};

export function formatMinute(minute: number) {
  const h = Math.floor(minute / 60);
  const m = Math.round(minute % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function mealSlots(): Slot[] {
  return meals.flatMap((meal) => {
    const start = timeMinutes(meal.start);
    const end = timeMinutes(meal.end);
    const slots: Slot[] = [];
    for (let minute = start; minute < end; minute += SLOT_MINUTES) {
      const slotEnd = Math.min(minute + SLOT_MINUTES, end);
      slots.push({
        meal: meal.name,
        start: minute,
        end: slotEnd,
        label: `${formatMinute(minute)}–${formatMinute(slotEnd)}`,
      });
    }
    return slots;
  });
}

export function shiftDate(dateKey: string, days: number) {
  return campusDateKey(new Date(atCampusMinute(dateKey, 720).getTime() + days * 86400000));
}

/** Monday = 0 … Sunday = 6 */
export function weekdayIndex(dateKey: string) {
  return (new Date(`${dateKey}T12:00:00Z`).getUTCDay() + 6) % 7;
}

/**
 * Occupancy in a slot: the busiest minute within it, using the same rule as the live board
 * (entries in the last D minutes). The rush is short, so sampling one minute would miss the peak.
 */
export function slotOccupancy(
  arrivals: readonly number[],
  mealStart: number,
  slot: Slot,
  duration: number,
  capacity: number,
): SlotStat {
  let peak = 0;
  for (let minute = slot.start; minute < slot.end; minute += 1) {
    const at = minute - mealStart;
    let raw = 0;
    for (let index = Math.max(0, at - duration + 1); index <= at; index += 1)
      raw += arrivals[index] ?? 0;
    peak = Math.max(peak, raw);
  }
  return { occupied: Math.min(peak, capacity), queue: Math.max(0, peak - capacity), capacity };
}

export function simulateDay(
  dateKey: string,
  durations: DiningDurations = DEFAULT_DURATIONS,
  settings: SimulationSettings = DEFAULT_SETTINGS,
): HistoryDay {
  const noon = atCampusMinute(dateKey, 720);
  const slots = mealSlots();
  const day: HistoryDay = {
    date: dateKey,
    weekday: weekdayIndex(dateKey),
    slots: {} as HistoryDay["slots"],
    diners: {} as HistoryDay["diners"],
  };
  for (const mess of messes) {
    const capacity = settings.capacities[mess.id];
    const arrivalsByMeal = Object.fromEntries(
      meals.map((meal) => [meal.name, generateArrivals(noon, mess.id, meal.name)]),
    ) as Record<MealName, number[]>;
    day.diners[mess.id] = Object.fromEntries(
      meals.map((meal) => [meal.name, arrivalsByMeal[meal.name].reduce((a, b) => a + b, 0)]),
    ) as Record<MealName, number>;
    day.slots[mess.id] = slots.map((slot) => {
      const meal = meals.find((m) => m.name === slot.meal);
      return slotOccupancy(
        arrivalsByMeal[slot.meal],
        timeMinutes(meal?.start ?? "00:00"),
        slot,
        durations[slot.meal],
        capacity,
      );
    });
  }
  return day;
}

/** The past `weeks` weeks before `todayKey` (today excluded), newest first. */
export function buildHistory(
  todayKey: string,
  durations: DiningDurations = DEFAULT_DURATIONS,
  settings: SimulationSettings = DEFAULT_SETTINGS,
  weeks = HISTORY_WEEKS,
): HistoryDay[] {
  return Array.from({ length: weeks * 7 }, (_, i) =>
    simulateDay(shiftDate(todayKey, -(i + 1)), durations, settings),
  );
}

function combine(day: HistoryDay, index: number, mess: MessFilter): SlotStat {
  const ids = mess === "all" ? messes.map((m) => m.id) : [mess];
  return ids.reduce(
    (total, id) => {
      const stat = day.slots[id][index];
      return {
        occupied: total.occupied + (stat?.occupied ?? 0),
        queue: total.queue + (stat?.queue ?? 0),
        capacity: total.capacity + (stat?.capacity ?? 0),
      };
    },
    { occupied: 0, queue: 0, capacity: 0 },
  );
}

export type SlotPrediction = {
  slot: Slot;
  percentage: number;
  queue: number;
  level: Exclude<CrowdLevel, "Closed">;
};

/** Average of the same weekday across history, per slot. */
export function predictWeekday(
  history: readonly HistoryDay[],
  weekday: number,
  mess: MessFilter,
  settings: SimulationSettings = DEFAULT_SETTINGS,
): SlotPrediction[] {
  const sameDays = history.filter((day) => day.weekday === weekday);
  return mealSlots().map((slot, index) => {
    if (!sameDays.length) return { slot, percentage: 0, queue: 0, level: "Low" };
    const stats = sameDays.map((day) => combine(day, index, mess));
    const occupied = stats.reduce((a, s) => a + s.occupied, 0) / stats.length;
    const queue = stats.reduce((a, s) => a + s.queue, 0) / stats.length;
    const capacity = stats[0]?.capacity ?? 1;
    const level = crowdLevel(occupied, capacity, queue >= 1 ? queue : 0, settings.thresholds);
    return {
      slot,
      percentage: (occupied / capacity) * 100,
      queue,
      level: level === "Closed" ? "Low" : level,
    };
  });
}

export function heatmap(
  history: readonly HistoryDay[],
  mess: MessFilter,
  settings: SimulationSettings = DEFAULT_SETTINGS,
) {
  return WEEKDAYS.map((name, weekday) => ({
    weekday: name,
    cells: predictWeekday(history, weekday, mess, settings),
  }));
}

export type MealRecommendation = {
  meal: MealName;
  best: { messId: MessId; slot: Slot; percentage: number; level: SlotPrediction["level"] };
  avoid: { messId: MessId; slot: Slot; percentage: number; level: SlotPrediction["level"] };
};

/** Best and worst mess + slot for each meal that has not finished yet today. */
export function bestTimesToday(
  history: readonly HistoryDay[],
  todayKey: string,
  nowMinute: number,
  settings: SimulationSettings = DEFAULT_SETTINGS,
): MealRecommendation[] {
  const weekday = weekdayIndex(todayKey);
  const byMess = messes.map((mess) => ({
    messId: mess.id,
    predictions: predictWeekday(history, weekday, mess.id, settings),
  }));
  return meals.flatMap((meal) => {
    if (timeMinutes(meal.end) <= nowMinute) return [];
    const mealSlotsOnly = mealSlots().filter((slot) => slot.meal === meal.name);
    const first = mealSlotsOnly[0]?.start;
    const last = mealSlotsOnly.at(-1)?.start;
    const candidates = byMess.flatMap(({ messId, predictions }) =>
      predictions
        .filter((p) => p.slot.meal === meal.name && p.slot.end > nowMinute)
        .map((p) => ({ messId, slot: p.slot, percentage: p.percentage, level: p.level })),
    );
    // Recommend from the main serving period: the opening and closing 15 minutes are always
    // empty (food not out yet / counters closing), which is not a useful tip.
    const core = candidates.filter((c) => c.slot.start !== first && c.slot.start !== last);
    if (!candidates.length) return [];
    const sorted = [...(core.length ? core : candidates)].sort(
      (a, b) => a.percentage - b.percentage || a.slot.start - b.slot.start,
    );
    const best = sorted[0];
    const avoid = sorted[sorted.length - 1];
    return best && avoid ? [{ meal: meal.name, best, avoid }] : [];
  });
}

export function summaryStats(
  history: readonly HistoryDay[],
  settings: SimulationSettings = DEFAULT_SETTINGS,
) {
  const days = Math.max(1, history.length);
  const mealTotals = meals.map((meal) => ({
    meal: meal.name,
    diners:
      history.reduce(
        (sum, day) => sum + messes.reduce((s, mess) => s + day.diners[mess.id][meal.name], 0),
        0,
      ) / days,
  }));
  const busiestMeal = [...mealTotals].sort((a, b) => b.diners - a.diners)[0];

  const slots = mealSlots();
  const messPeaks = messes.map((mess) => {
    const average =
      history.reduce((sum, day) => {
        const peak = Math.max(
          ...day.slots[mess.id].map((s) => (s.occupied + s.queue) / s.capacity),
        );
        return sum + peak;
      }, 0) / days;
    return { messId: mess.id, name: mess.name, peakPercentage: average * 100 };
  });
  const busiestMess = [...messPeaks].sort((a, b) => b.peakPercentage - a.peakPercentage)[0];

  // Quietest slot across the week (combined messes), ignoring the opening and closing slot
  // of each meal, which are always near-empty and not a useful tip.
  let quietest: { weekday: string; slot: Slot; percentage: number } | null = null;
  for (let weekday = 0; weekday < 7; weekday += 1) {
    const predictions = predictWeekday(history, weekday, "all", settings);
    predictions.forEach((p, index) => {
      const previous = slots[index - 1];
      const next = slots[index + 1];
      const edge = previous?.meal !== p.slot.meal || next?.meal !== p.slot.meal;
      if (edge) return;
      if (!quietest || p.percentage < quietest.percentage)
        quietest = {
          weekday: WEEKDAYS[weekday] ?? "Monday",
          slot: p.slot,
          percentage: p.percentage,
        };
    });
  }

  const averageDailyFootfall = Math.round(
    history.reduce(
      (sum, day) =>
        sum +
        messes.reduce(
          (s, mess) => s + meals.reduce((m, meal) => m + day.diners[mess.id][meal.name], 0),
          0,
        ),
      0,
    ) / days,
  );

  return {
    busiestMeal,
    busiestMess,
    quietest: quietest as { weekday: string; slot: Slot; percentage: number } | null,
    averageDailyFootfall,
    mealTotals,
  };
}

/** Expected diners per mess for one meal on a weekday (average over history). */
export function expectedDiners(
  history: readonly HistoryDay[],
  weekday: number,
  meal: MealName,
  mess: MessFilter = "all",
) {
  const sameDays = history.filter((day) => day.weekday === weekday);
  if (!sameDays.length) return 0;
  const ids = mess === "all" ? messes.map((m) => m.id) : [mess];
  return (
    sameDays.reduce((sum, day) => sum + ids.reduce((s, id) => s + day.diners[id][meal], 0), 0) /
    sameDays.length
  );
}
