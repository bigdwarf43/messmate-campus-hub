import { describe, expect, it } from "vitest";
import { defaultMenuData } from "@/lib/menu";
import { DEFAULT_SETTINGS, estimateMess, atCampusMinute } from "@/lib/simulation";
import {
  buildHistory,
  bestTimesToday,
  heatmap,
  mealSlots,
  predictWeekday,
  shiftDate,
  simulateDay,
  summaryStats,
  weekdayIndex,
} from "@/lib/insights";
import {
  checkSubmission,
  dishScores,
  parseFeedback,
  seedFeedback,
  startedMeals,
  weekComparison,
  type FeedbackEntry,
} from "@/lib/feedback";
import {
  applyStaffLogs,
  dishWaste,
  parseStaffLogs,
  prepSuggestions,
  simulateWastage,
  validateStaffLog,
  wasteShare,
  wastageKpis,
} from "@/lib/wastage";

const today = "2026-12-09"; // Wednesday
const history = buildHistory(today);
const feedback = seedFeedback(today, defaultMenuData);

describe("Insights", () => {
  it("builds 32 slots inside the four meal windows", () => {
    const slots = mealSlots();
    expect(slots).toHaveLength(10 + 8 + 6 + 8);
    expect(slots[0]?.label).toBe("08:00–08:15");
    expect(slots.at(-1)?.label).toBe("21:45–22:00");
  });
  it("covers the 4 weeks before today, excluding today", () => {
    expect(history).toHaveLength(28);
    expect(history[0]?.date).toBe("2026-12-08");
    expect(history.at(-1)?.date).toBe(shiftDate(today, -28));
    expect(history.some((d) => d.date === today)).toBe(false);
  });
  it("uses the busiest minute of the slot, matching the live board", () => {
    const day = simulateDay("2026-12-07");
    const index = mealSlots().findIndex((s) => s.label === "13:45–14:00");
    const minutes = Array.from({ length: 15 }, (_, i) =>
      estimateMess(atCampusMinute("2026-12-07", 13 * 60 + 45 + i), "j"),
    );
    const peak = minutes.reduce((a, b) => (b.rawOccupancy > a.rawOccupancy ? b : a));
    expect(day.slots.j[index]?.occupied).toBe(peak.occupied);
    expect(day.slots.j[index]?.queue).toBe(peak.queue);
  });
  it("is deterministic", () => {
    expect(buildHistory(today)).toEqual(history);
  });
  it("heatmap has 7 weekdays × 32 slots with percentages 0–100", () => {
    const map = heatmap(history, "all");
    expect(map).toHaveLength(7);
    for (const row of map) {
      expect(row.cells).toHaveLength(32);
      for (const cell of row.cells) {
        expect(cell.percentage).toBeGreaterThanOrEqual(0);
        expect(cell.percentage).toBeLessThanOrEqual(100);
      }
    }
  });
  it("predicts busier lunch than breakfast", () => {
    const p = predictWeekday(history, weekdayIndex(today), "phase-5");
    const peak = (meal: string) =>
      Math.max(...p.filter((x) => x.slot.meal === meal).map((x) => x.percentage));
    expect(peak("Lunch")).toBeGreaterThan(peak("Breakfast"));
  });
  it("recommends only meals that have not ended, and never past slots", () => {
    const recs = bestTimesToday(history, today, 14 * 60 + 10);
    expect(recs.map((r) => r.meal)).toEqual(["Lunch", "Evening Snacks", "Dinner"]);
    const lunch = recs[0];
    expect(lunch?.best.slot.end).toBeGreaterThan(14 * 60 + 10);
    expect(lunch?.best.percentage).toBeLessThanOrEqual(lunch?.avoid.percentage ?? 0);
  });
  it("returns no recommendations after dinner", () => {
    expect(bestTimesToday(history, today, 22 * 60 + 5)).toEqual([]);
  });
  it("summarises the week", () => {
    const stats = summaryStats(history, DEFAULT_SETTINGS);
    expect(stats.busiestMeal?.meal).toBe("Lunch");
    expect(stats.averageDailyFootfall).toBeGreaterThan(3000);
    expect(stats.quietest).not.toBeNull();
  });
});

describe("Feedback", () => {
  it("seeds 150 entries from the 14 days before today", () => {
    expect(feedback).toHaveLength(150);
    expect(feedback.every((e) => e.date < today && e.date >= shiftDate(today, -14))).toBe(true);
    expect(seedFeedback(today, defaultMenuData)).toEqual(feedback);
  });
  it("has a mix of positive and critical ratings and comments", () => {
    const overall = feedback.map((e) => e.ratings.overall);
    expect(Math.min(...overall)).toBeLessThanOrEqual(2);
    expect(Math.max(...overall)).toBe(5);
    expect(feedback.filter((e) => e.comment).length).toBeGreaterThan(60);
  });
  it("opens feedback only for meals that have started", () => {
    expect(startedMeals(7 * 60)).toEqual([]);
    expect(startedMeals(13 * 60)).toEqual(["Breakfast", "Lunch"]);
  });
  const ratings = { overall: 4, taste: 4, quality: 4, hygiene: 5, satisfaction: 4 };
  it("allows one submission per user per meal per day", () => {
    const own: FeedbackEntry = {
      ...(feedback[0] as FeedbackEntry),
      email: "aparna@iimk.ac.in",
      date: today,
      meal: "Lunch",
    };
    expect(
      checkSubmission([own], "aparna@iimk.ac.in", today, "Lunch", 14 * 60, ratings, ""),
    ).toEqual({ ok: false, reason: "You've already rated this meal." });
    expect(
      checkSubmission([own], "aparna@iimk.ac.in", today, "Breakfast", 14 * 60, ratings, ""),
    ).toEqual({ ok: true });
  });
  it("rejects meals that have not started, missing ratings and long comments", () => {
    expect(checkSubmission([], "a@iimk.ac.in", today, "Dinner", 14 * 60, ratings, "").ok).toBe(
      false,
    );
    expect(
      checkSubmission([], "a@iimk.ac.in", today, "Lunch", 14 * 60, { overall: 4 }, "").ok,
    ).toBe(false);
    expect(
      checkSubmission([], "a@iimk.ac.in", today, "Lunch", 14 * 60, ratings, "x".repeat(301)).ok,
    ).toBe(false);
  });
  it("compares this week with last week for every dimension", () => {
    const comparison = weekComparison(feedback, today);
    expect(comparison.map((c) => c.dimension)).toEqual([
      "overall",
      "taste",
      "quality",
      "hygiene",
      "satisfaction",
    ]);
    for (const c of comparison) {
      expect(c.current).toBeGreaterThanOrEqual(1);
      expect(c.current).toBeLessThanOrEqual(5);
    }
  });
  it("ranks top and least liked dishes", () => {
    const { top, least } = dishScores(feedback, defaultMenuData);
    expect(top.length).toBeGreaterThan(0);
    expect(least.length).toBeGreaterThan(0);
    expect(top.every((d) => d.score > 0)).toBe(true);
    expect(least.every((d) => d.score < 0)).toBe(true);
  });
  it("drops damaged saved entries", () => {
    expect(parseFeedback([feedback[0], { id: 1 }, null, "x"])).toEqual([feedback[0]]);
    expect(parseFeedback("nope")).toEqual([]);
  });
});

describe("Wastage", () => {
  const records = simulateWastage(history, feedback);
  it("simulates 14 days × 4 meals × 3 messes", () => {
    expect(records).toHaveLength(14 * 4 * 3);
    for (const r of records) {
      expect(r.consumed + r.wasted).toBeCloseTo(r.prepared, 0);
      expect(r.wasted / r.prepared).toBeLessThanOrEqual(0.26);
    }
  });
  it("wastes 8–14% normally and more after a poorly rated meal", () => {
    expect(wasteShare(0, 4.5)).toBeCloseTo(0.08);
    expect(wasteShare(1, 4.5)).toBeCloseTo(0.14);
    expect(wasteShare(0.5, 2)).toBeGreaterThan(wasteShare(0.5, 4));
  });
  it("lets staff entries replace the simulated record", () => {
    const target = records[0];
    if (!target) throw new Error("no records");
    const updated = applyStaffLogs(records, [
      {
        date: target.date,
        meal: target.meal,
        messId: target.messId,
        prepared: 100,
        wasted: 5,
        createdAt: 1,
      },
    ]);
    const row = updated.find(
      (r) => r.date === target.date && r.meal === target.meal && r.messId === target.messId,
    );
    expect(row).toMatchObject({ prepared: 100, wasted: 5, consumed: 95, source: "staff" });
    expect(updated).toHaveLength(records.length);
  });
  it("adds today's staff entry as a new record", () => {
    const updated = applyStaffLogs(
      records,
      [{ date: today, meal: "Breakfast", messId: "j", prepared: 60, wasted: 6, createdAt: 1 }],
      history,
    );
    expect(updated).toHaveLength(records.length + 1);
    expect(updated.at(-1)?.diners).toBeGreaterThan(0);
  });
  it("computes weekly KPIs", () => {
    const kpis = wastageKpis(records, today);
    expect(kpis.wastedKg).toBeGreaterThan(0);
    expect(kpis.wastePercent).toBeGreaterThan(7);
    expect(kpis.wastePercent).toBeLessThan(20);
    expect(kpis.perDinerGrams).toBeGreaterThan(10);
  });
  it("flags dishes with high waste and low rating", () => {
    const dishes = dishWaste(records, feedback, defaultMenuData);
    expect(dishes.length).toBeGreaterThan(20);
    expect(dishes[0]?.wastePercent).toBeGreaterThanOrEqual(dishes.at(-1)?.wastePercent ?? 0);
    for (const d of dishes) expect(d.review).toBe(d.wastePercent >= 17 && d.rating < 3.2);
    expect(dishes.filter((d) => d.review).length).toBeGreaterThan(0);
  });
  it("suggests less food than the usual fixed portion", () => {
    const dishes = dishWaste(records, feedback, defaultMenuData);
    const suggestions = prepSuggestions(records, history, dishes, defaultMenuData, today);
    expect(suggestions.map((s) => s.meal)).toEqual([
      "Breakfast",
      "Lunch",
      "Evening Snacks",
      "Dinner",
    ]);
    for (const s of suggestions) {
      expect(s.suggestedKg).toBeLessThan(s.usualKg);
      expect(s.savedKg).toBeGreaterThan(0);
      expect(s.byMess.reduce((a, m) => a + m.suggestedKg, 0)).toBeCloseTo(s.suggestedKg, 0);
    }
  });
  it("validates staff entries", () => {
    const base = { date: today, meal: "Lunch", messId: "h", prepared: "120", wasted: "10" };
    expect(validateStaffLog(base, today, 5).ok).toBe(true);
    expect(validateStaffLog({ ...base, wasted: "130" }, today, 5).ok).toBe(false);
    expect(validateStaffLog({ ...base, prepared: "" }, today, 5).ok).toBe(false);
    expect(validateStaffLog({ ...base, date: shiftDate(today, 1) }, today, 5).ok).toBe(false);
    expect(validateStaffLog({ ...base, date: shiftDate(today, -14) }, today, 5).ok).toBe(false);
    expect(
      parseStaffLogs([{ ...base, prepared: 120, wasted: 10, createdAt: 1 }, { x: 1 }]),
    ).toHaveLength(1);
  });
});
