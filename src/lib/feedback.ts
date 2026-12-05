import type { DayName, MealName, MenuData } from "@/data/menu-types";
import { meals, messes } from "./smms-config";
import { seededRandom, timeMinutes, atCampusMinute, type MessId } from "./simulation";
import { shiftDate, weekdayIndex, WEEKDAYS } from "./insights";

export const FEEDBACK_SEED_COUNT = 150;
export const FEEDBACK_DAYS = 14;
export const COMMENT_LIMIT = 300;
export const DIMENSIONS = ["overall", "taste", "quality", "hygiene", "satisfaction"] as const;
export type Dimension = (typeof DIMENSIONS)[number];
export const DIMENSION_LABELS: Record<Dimension, string> = {
  overall: "Overall",
  taste: "Taste",
  quality: "Quality",
  hygiene: "Hygiene",
  satisfaction: "Satisfaction",
};
export type Ratings = Record<Dimension, number>;
export type FeedbackEntry = {
  id: string;
  /** Lower-case institutional email, or "" for seeded entries. */
  email: string;
  /** Display name: email name part or "Anonymous". */
  author: string;
  date: string;
  meal: MealName;
  messId: MessId;
  ratings: Ratings;
  loved: string[];
  disliked: string[];
  comment: string;
  createdAt: number;
};

const AUTHORS = [
  "rahul",
  "sneha",
  "arjun",
  "meera",
  "karthik",
  "divya",
  "rohan",
  "ananya",
  "vikram",
  "pooja",
  "nikhil",
  "kavya",
  "aditya",
  "ishita",
  "siddharth",
  "neha",
  "varun",
  "riya",
  "abhishek",
  "nandana",
];
export const STAPLES = new Set([
  "veg-salad",
  "wheat-chapati",
  "chapati-phulka",
  "plain-rice",
  "pickle",
  "pappad",
  "fryums",
  "tea",
  "coffee",
  "tea-coffee-milk",
  "bread-butter-jam",
  "boiled-pulses",
  "onion-salad",
  "curd",
  "plain-curd",
  "buttermilk",
  "jeera-buttermilk",
]);
const POSITIVE = [
  "Loved the {dish} today!",
  "{dish} was really well made, please repeat it.",
  "Great taste, the {dish} reminded me of home.",
  "Queue moved quickly and the food was hot.",
  "Portions were generous and the {dish} was fresh.",
  "Good variety today, well done mess team.",
];
const NEUTRAL = [
  "Decent meal. The {dish} could use a little more spice.",
  "Food was okay, but seating was hard to find.",
  "{dish} was fine, rest of the meal was average.",
  "Average day. Would like more fruit options.",
];
const CRITICAL = [
  "{dish} was too watery today.",
  "{dish} was cold by the time I got it.",
  "Tables near the counter were not clean.",
  "{dish} was too oily, please reduce the oil.",
  "Long wait and the {dish} ran out early.",
  "Plates were not properly dried.",
];
// Hygiene and service vary a little between messes; the food itself is common.
const MESS_BASE: Record<MessId, { base: number; hygiene: number }> = {
  "phase-5": { base: 3.9, hygiene: 0.1 },
  j: { base: 3.8, hygiene: 0 },
  h: { base: 3.6, hygiene: -0.5 },
};

export function dayName(dateKey: string): DayName {
  return WEEKDAYS[weekdayIndex(dateKey)] ?? "Monday";
}

const clampRating = (value: number) => Math.max(1, Math.min(5, Math.round(value)));

/** How much students like a dish, stable per dish id (0–1). */
export function dishAppeal(id: string) {
  return seededRandom(`appeal:${id}`)();
}

function pick<T>(list: readonly T[], random: () => number): T {
  return list[Math.floor(random() * list.length)] as T;
}

export function seedFeedback(
  todayKey: string,
  menu: MenuData,
  count = FEEDBACK_SEED_COUNT,
): FeedbackEntry[] {
  const random = seededRandom(`feedback:${todayKey}`);
  const entries: FeedbackEntry[] = [];
  for (let i = 0; i < count; i += 1) {
    const date = shiftDate(todayKey, -(1 + Math.floor(random() * FEEDBACK_DAYS)));
    const meal = pick(meals, random);
    const mess = pick(messes, random);
    const items = menu.schedule[dayName(date)][meal.name].filter((id) => !STAPLES.has(id));
    // A shared "how good was this meal" factor, so all messes agree on the same meal.
    const mealFactor = seededRandom(`meal-quality:${date}:${meal.name}`)() * 1.2 - 0.7;
    const appeal = items.length
      ? items.reduce((sum, id) => sum + dishAppeal(id), 0) / items.length - 0.5
      : 0;
    const center = MESS_BASE[mess.id].base + mealFactor + appeal;
    const noise = () => random() * 1.4 - 0.7;
    const overall = clampRating(center + noise());
    const ratings: Ratings = {
      overall,
      taste: clampRating(center + 0.1 + noise()),
      quality: clampRating(center + noise()),
      hygiene: clampRating(center + MESS_BASE[mess.id].hygiene + noise()),
      satisfaction: clampRating((overall + center) / 2 + noise() * 0.5),
    };
    const loved: string[] = [];
    const disliked: string[] = [];
    for (const id of items) {
      const roll = random();
      const appealOfDish = dishAppeal(id);
      if (roll < 0.22 * appealOfDish * (overall / 3)) loved.push(id);
      else if (roll > 1 - 0.22 * (1 - appealOfDish) * ((6 - overall) / 3)) disliked.push(id);
    }
    let comment = "";
    if (random() < 0.6) {
      const pool = overall >= 4 ? POSITIVE : overall <= 2 ? CRITICAL : NEUTRAL;
      const dishId =
        overall >= 4 ? (loved[0] ?? pick(items, random)) : (disliked[0] ?? pick(items, random));
      const dish = menu.items.find((item) => item.id === dishId)?.name ?? "food";
      comment = pick(pool, random).replace("{dish}", dish);
      comment = comment.charAt(0).toUpperCase() + comment.slice(1);
    }
    const end = timeMinutes(meal.end);
    const createdAt = atCampusMinute(date, end - 30 + Math.floor(random() * 120)).getTime();
    entries.push({
      id: `seed-${todayKey}-${i}`,
      email: "",
      author: random() < 0.2 ? "Anonymous" : pick(AUTHORS, random),
      date,
      meal: meal.name,
      messId: mess.id,
      ratings,
      loved,
      disliked,
      comment,
      createdAt,
    });
  }
  return entries;
}

export function validRatings(value: unknown): value is Ratings {
  if (typeof value !== "object" || value === null) return false;
  return DIMENSIONS.every((d) => {
    const v = Reflect.get(value, d);
    return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5;
  });
}

export function parseFeedback(value: unknown): FeedbackEntry[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((v: unknown) => {
    if (typeof v !== "object" || v === null) return [];
    const get = (key: string) => Reflect.get(v, key);
    const [id, email, author, date, meal, messId, ratings, loved, disliked, comment, createdAt] = [
      "id",
      "email",
      "author",
      "date",
      "meal",
      "messId",
      "ratings",
      "loved",
      "disliked",
      "comment",
      "createdAt",
    ].map(get);
    const strings = (list: unknown) =>
      Array.isArray(list) && list.every((x) => typeof x === "string");
    if (
      typeof id !== "string" ||
      typeof email !== "string" ||
      typeof author !== "string" ||
      typeof date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !meals.some((m) => m.name === meal) ||
      !messes.some((m) => m.id === messId) ||
      !validRatings(ratings) ||
      !strings(loved) ||
      !strings(disliked) ||
      typeof comment !== "string" ||
      comment.length > COMMENT_LIMIT ||
      typeof createdAt !== "number"
    )
      return [];
    return [
      {
        id,
        email,
        author,
        date,
        meal: meal as MealName,
        messId: messId as MessId,
        ratings,
        loved: loved as string[],
        disliked: disliked as string[],
        comment,
        createdAt,
      },
    ];
  });
}

/** Meals of the day that have already started (feedback opens when a meal starts). */
export function startedMeals(nowMinute: number): MealName[] {
  return meals.filter((meal) => timeMinutes(meal.start) <= nowMinute).map((meal) => meal.name);
}

export function findOwnFeedback(
  entries: readonly FeedbackEntry[],
  email: string,
  date: string,
  meal: MealName,
) {
  return entries.find((e) => e.email && e.email === email && e.date === date && e.meal === meal);
}

export type SubmitCheck = { ok: true } | { ok: false; reason: string };
export function checkSubmission(
  entries: readonly FeedbackEntry[],
  email: string,
  date: string,
  meal: MealName,
  nowMinute: number,
  ratings: Partial<Ratings>,
  comment: string,
): SubmitCheck {
  if (!startedMeals(nowMinute).includes(meal))
    return { ok: false, reason: `${meal} feedback opens when the meal starts.` };
  if (findOwnFeedback(entries, email, date, meal))
    return { ok: false, reason: "You've already rated this meal." };
  if (!validRatings(ratings)) return { ok: false, reason: "Please rate all five categories." };
  if (comment.length > COMMENT_LIMIT)
    return { ok: false, reason: `Comments can be up to ${COMMENT_LIMIT} characters.` };
  return { ok: true };
}

function average(values: readonly number[]) {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}

export function inRange(date: string, from: string, to: string) {
  return date >= from && date <= to;
}

/** This week (last 7 days incl. today) vs the 7 days before, per dimension. */
export function weekComparison(entries: readonly FeedbackEntry[], todayKey: string) {
  const thisFrom = shiftDate(todayKey, -6);
  const lastFrom = shiftDate(todayKey, -13);
  const lastTo = shiftDate(todayKey, -7);
  const current = entries.filter((e) => inRange(e.date, thisFrom, todayKey));
  const previous = entries.filter((e) => inRange(e.date, lastFrom, lastTo));
  return DIMENSIONS.map((dimension) => {
    const now = average(current.map((e) => e.ratings[dimension]));
    const before = average(previous.map((e) => e.ratings[dimension]));
    return {
      dimension,
      label: DIMENSION_LABELS[dimension],
      current: now,
      previous: before,
      change: current.length && previous.length ? now - before : 0,
      count: current.length,
    };
  });
}

export function averageOverallBy(
  entries: readonly FeedbackEntry[],
  key: "meal" | "messId",
): { key: string; label: string; average: number; count: number }[] {
  const groups =
    key === "meal"
      ? meals.map((m) => ({ key: m.name, label: m.name }))
      : messes.map((m) => ({ key: m.id, label: m.name }));
  return groups.map((group) => {
    const matching = entries.filter((e) => e[key] === group.key);
    return {
      ...group,
      average: Number(average(matching.map((e) => e.ratings.overall)).toFixed(2)),
      count: matching.length,
    };
  });
}

export type DishScore = {
  id: string;
  name: string;
  loved: number;
  disliked: number;
  score: number;
};
export function dishScores(entries: readonly FeedbackEntry[], menu: MenuData, minMentions = 3) {
  const counts = new Map<string, { loved: number; disliked: number }>();
  for (const entry of entries) {
    for (const id of entry.loved) {
      const c = counts.get(id) ?? { loved: 0, disliked: 0 };
      c.loved += 1;
      counts.set(id, c);
    }
    for (const id of entry.disliked) {
      const c = counts.get(id) ?? { loved: 0, disliked: 0 };
      c.disliked += 1;
      counts.set(id, c);
    }
  }
  const scores: DishScore[] = [];
  for (const [id, c] of counts) {
    const mentions = c.loved + c.disliked;
    if (mentions < minMentions) continue;
    const name = menu.items.find((item) => item.id === id)?.name;
    if (!name) continue;
    scores.push({ id, name, ...c, score: (c.loved - c.disliked) / mentions });
  }
  const top = [...scores]
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || b.loved - a.loved)
    .slice(0, 5);
  const least = [...scores]
    .filter((s) => s.score < 0)
    .sort((a, b) => a.score - b.score || b.disliked - a.disliked)
    .slice(0, 5);
  return { top, least, all: scores };
}

export function recentComments(entries: readonly FeedbackEntry[], nowMs: number, limit = 8) {
  return entries
    .filter((e) => e.comment && e.createdAt <= nowMs)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, limit);
}

export function relativeTime(timestamp: number, nowMs: number) {
  const minutes = Math.max(0, Math.round((nowMs - timestamp) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/** Average overall rating for a meal on a date (optionally one mess). */
export function mealRating(
  entries: readonly FeedbackEntry[],
  date: string,
  meal: MealName,
  messId?: MessId,
) {
  const matching = entries.filter(
    (e) => e.date === date && e.meal === meal && (!messId || e.messId === messId),
  );
  return matching.length ? average(matching.map((e) => e.ratings.overall)) : null;
}
