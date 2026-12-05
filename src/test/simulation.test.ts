import { describe, expect, it } from "vitest";
import {
  DEFAULT_DURATIONS,
  EXPECTED_DINERS,
  MESS_SHARES,
  seededRandom,
  arrivalWeights,
  generateArrivals,
  dayFactor,
  crowdLevel,
  occupancyFromRaw,
  estimateMess,
  crowdBoard,
  bestChoice,
  roundEstimate,
  parseDurations,
  advanceDemo,
  campusMinute,
  campusDateKey,
  atCampusMinute,
  dateForWeekday,
} from "@/lib/simulation";
import { meals, messes } from "@/lib/smms-config";
const monday = new Date("2026-12-07T08:00:00+05:30");
describe("Seeded campus arrivals", () => {
  it("repeats the same seed without relying on device randomness", () => {
    const a = seededRandom("2026-12-07:Phase 5 Mess");
    const b = seededRandom("2026-12-07:Phase 5 Mess");
    expect(Array.from({ length: 50 }, a)).toEqual(Array.from({ length: 50 }, b));
  });
  it("differs by date and mess", () => {
    expect(generateArrivals(monday, "j", "Lunch")).not.toEqual(
      generateArrivals(new Date("2026-12-08T08:00:00+05:30"), "j", "Lunch"),
    );
    expect(generateArrivals(monday, "j", "Lunch")).not.toEqual(
      generateArrivals(monday, "h", "Lunch"),
    );
  });
  it("bounds per-minute noise to ±15%", () => {
    const low = arrivalWeights(120, () => 0);
    const high = arrivalWeights(120, () => 1);
    expect(low[48]).toBeCloseTo(0.85);
    expect(high[48]).toBeCloseTo(1.15);
  });
  it("peaks 40% into the meal window before noise", () => {
    const w = arrivalWeights(120, () => 0.5);
    expect(w.indexOf(Math.max(...w))).toBe(48);
    expect(w[0]).toBeLessThan(w[48] ?? 0);
    expect(w[119]).toBeLessThan(w[48] ?? 0);
  });
  it.each([
    ["Breakfast", 700],
    ["Lunch", 1100],
    ["Evening Snacks", 500],
    ["Dinner", 1050],
  ] as const)("preserves %s expected total %i", (meal, total) => {
    expect(EXPECTED_DINERS[meal]).toBe(total);
    expect(
      messes.reduce(
        (sum, mess) => sum + generateArrivals(monday, mess.id, meal).reduce((a, b) => a + b, 0),
        0,
      ),
    ).toBe(total);
  });
  it("splits lunch 45%, 32%, 23%", () => {
    expect(MESS_SHARES).toEqual({ "phase-5": 0.45, j: 0.32, h: 0.23 });
    expect(
      messes.map((m) => generateArrivals(monday, m.id, "Lunch").reduce((a, b) => a + b, 0)),
    ).toEqual([495, 352, 253]);
  });
  it.each(["2026-12-05", "2026-12-06"])("applies weekend breakfast ×0.6 on %s", (date) => {
    const now = new Date(`${date}T08:00:00+05:30`);
    expect(dayFactor(now, "Breakfast")).toBe(0.6);
    expect(
      messes.reduce(
        (s, m) => s + generateArrivals(now, m.id, "Breakfast").reduce((a, b) => a + b, 0),
        0,
      ),
    ).toBe(420);
  });
  it("applies Sunday lunch ×1.15", () => {
    expect(dayFactor(new Date("2026-12-06T13:00:00+05:30"), "Lunch")).toBe(1.15);
  });
  it("leaves other meals unchanged", () => {
    expect(dayFactor(monday, "Breakfast")).toBe(1);
    expect(dayFactor(monday, "Dinner")).toBe(1);
  });
  it("varies dinner by weekday", () => {
    expect(dayFactor(new Date("2026-12-11T20:00:00+05:30"), "Dinner")).toBe(1.2);
    expect(dayFactor(new Date("2026-12-12T20:00:00+05:30"), "Dinner")).toBe(0.8);
    expect(dayFactor(new Date("2026-12-06T20:00:00+05:30"), "Dinner")).toBe(0.9);
  });
});
describe("Occupancy and queue rules", () => {
  it("uses requested dining durations", () => {
    expect(DEFAULT_DURATIONS).toEqual({
      Breakfast: 15,
      Lunch: 25,
      "Evening Snacks": 12,
      Dinner: 25,
    });
  });
  it("counts only the last D minutes of arrivals", () => {
    const now = new Date("2026-12-07T13:30:00+05:30");
    const arrivals = generateArrivals(now, "j", "Lunch");
    const result = estimateMess(now, "j");
    expect(result.rawOccupancy).toBe(arrivals.slice(6, 31).reduce((a, b) => a + b, 0));
  });
  it("adds only recent same-mess entry scans", () => {
    const now = new Date("2026-12-07T13:00:00+05:30");
    const base = estimateMess(now, "j");
    const scans = [
      { messId: "j" as const, timestamp: now.getTime(), count: 10 },
      { messId: "j" as const, timestamp: now.getTime() - 25 * 60000, count: 99 },
      { messId: "j" as const, timestamp: now.getTime() + 60000, count: 99 },
      { messId: "h" as const, timestamp: now.getTime(), count: 99 },
    ];
    expect(estimateMess(now, "j", DEFAULT_DURATIONS, scans).rawOccupancy).toBe(
      base.rawOccupancy + 10,
    );
  });
  it("caps occupied and computes available queue and wait", () => {
    expect(occupancyFromRaw(310, 250, 25)).toMatchObject({
      occupied: 250,
      available: 0,
      queue: 60,
      estimatedWaitMinutes: 6,
      level: "Full",
    });
  });
  it("has no wait below capacity", () => {
    expect(occupancyFromRaw(182, 250, 25)).toMatchObject({
      occupied: 182,
      available: 68,
      queue: 0,
      estimatedWaitMinutes: 0,
    });
  });
  it.each([
    [39, "Low"],
    [40, "Moderate"],
    [74, "Moderate"],
    [75, "High"],
    [94, "High"],
    [95, "Full"],
  ] as const)("classifies %i percent as %s", (occupied, level) => {
    expect(crowdLevel(occupied, 100, 0)).toBe(level);
  });
  it("marks Full for any queue", () => {
    expect(crowdLevel(10, 100, 1)).toBe("Full");
  });
  it("shows Closed with next opening outside windows", () => {
    expect(estimateMess(new Date("2026-12-07T11:00:00+05:30"), "j")).toMatchObject({
      open: false,
      level: "Closed",
      nextOpening: "Lunch at 13:00",
    });
    expect(estimateMess(new Date("2026-12-07T22:00:00+05:30"), "j").nextOpening).toBe(
      "Tomorrow · Breakfast at 08:00",
    );
  });
  it("closes exactly at meal end", () => {
    for (const meal of meals)
      expect(estimateMess(new Date(`2026-12-07T${meal.end}:00+05:30`), "h").open).toBe(false);
  });
  it("ranks the least full open mess", () => {
    const board = crowdBoard(new Date("2026-12-07T13:30:00+05:30"));
    expect(bestChoice(board)?.mess.id).toBe("h");
  });
  it("has no recommendation when all closed", () => {
    expect(bestChoice(crowdBoard(new Date("2026-12-07T11:00:00+05:30")))).toBeUndefined();
  });
  it("compares trend to five minutes ago", () => {
    expect(
      crowdBoard(new Date("2026-12-07T13:35:00+05:30")).every((m) => m.trend === "Filling up"),
    ).toBe(true);
    expect(
      crowdBoard(new Date("2026-12-07T14:15:00+05:30")).every((m) => m.trend === "Emptying"),
    ).toBe(true);
  });
  it("rounds displayed estimates to the nearest five", () => {
    expect(roundEstimate(182)).toBe(180);
    expect(roundEstimate(183)).toBe(185);
  });
  it("adjustable duration changes occupancy", () => {
    const now = new Date("2026-12-07T14:00:00+05:30");
    expect(
      estimateMess(now, "j", { ...DEFAULT_DURATIONS, Lunch: 50 }).rawOccupancy,
    ).toBeGreaterThan(estimateMess(now, "j").rawOccupancy);
  });
  it("restores saved valid duration values and ignores invalid ones", () => {
    expect(parseDurations({ Lunch: 40, Dinner: 0, Breakfast: "bad" })).toEqual({
      ...DEFAULT_DURATIONS,
      Lunch: 40,
    });
  });
});
describe("Shared demo clock arithmetic", () => {
  it.each([1, 10, 60])("advances at %i× speed", (speed) => {
    const now = atCampusMinute("2026-12-07", 780);
    expect(advanceDemo(now, 3000, speed).getTime() - now.getTime()).toBe(3000 * speed);
  });
  it("wraps 22:30 to 06:00 the next day", () => {
    const next = advanceDemo(atCampusMinute("2026-12-07", 1349), 120000, 1);
    expect(campusDateKey(next)).toBe("2026-12-08");
    expect(campusMinute(next)).toBe(361);
  });
  it("selects weekdays in the current campus week", () => {
    expect(dateForWeekday(new Date("2026-12-04T20:00:00+05:30"), 6)).toBe("2026-12-06");
  });
});
