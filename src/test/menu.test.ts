import { describe, expect, it } from "vitest";
import { foodItems } from "@/data/food-items";
import { weeklyMenu } from "@/data/weekly-menu";
import { days, getMenuItems, filterMenu, getBadges, mealTotals, getMenuDefaults } from "@/lib/menu";
import { meals } from "@/lib/smms-config";
import fixture from "./menu-fixture.json";
import type { FoodItem } from "@/data/menu-types";
const sample: FoodItem = {
  id: "sample",
  name: "Sample",
  serving: "1 bowl",
  kcal: 119,
  protein: 15,
  carbs: 5,
  fat: 2,
  fibre: 6,
  diet: "Veg",
};
describe("Provided menu and nutrition", () => {
  it("contains all 50 nutrition items with unique ids", () => {
    expect(foodItems).toHaveLength(50);
    expect(new Set(foodItems.map((item) => item.id)).size).toBe(50);
  });
  it.each(fixture.items)("preserves the supplied serving and nutrition for $name", (expected) => {
    const actual = foodItems.find((item) => item.name === expected.name);
    expect(actual).toMatchObject(expected);
  });
  for (const day of days)
    for (const meal of meals) {
      it(`preserves ${day} ${meal.name} items and order`, () => {
        const expectedDay = fixture.schedule[day];
        expect(getMenuItems(day, meal.name).map((item) => item.name)).toEqual(
          expectedDay[meal.name],
        );
        expect(getMenuItems(day, meal.name)).toHaveLength(weeklyMenu[day][meal.name].length);
      });
    }
  it("computes high protein at 15g, not below", () => {
    expect(getBadges(sample)).toContain("High protein");
    expect(getBadges({ ...sample, protein: 14.9 })).not.toContain("High protein");
  });
  it("computes high fibre at 6g, not below", () => {
    expect(getBadges(sample)).toContain("High fibre");
    expect(getBadges({ ...sample, fibre: 5.9 })).not.toContain("High fibre");
  });
  it("marks Light only below 120 kcal", () => {
    expect(getBadges(sample)).toContain("Light");
    expect(getBadges({ ...sample, kcal: 120 })).not.toContain("Light");
  });
  it("All includes every item", () => {
    expect(filterMenu(foodItems, "All")).toHaveLength(50);
  });
  it("Veg only excludes eggs and meat", () => {
    expect(
      filterMenu(getMenuItems("Monday", "Breakfast"), "Veg only").map((item) => item.name),
    ).toEqual(["Idli", "Sambar", "Coconut chutney", "Bread toast with butter", "Tea", "Coffee"]);
  });
  it("Non-Veg includes meat and fish but not eggs", () => {
    expect(filterMenu(getMenuItems("Monday", "Lunch"), "Non-Veg").map((item) => item.name)).toEqual(
      ["Chicken curry"],
    );
  });
  it("High protein filters at 15g", () => {
    expect(
      filterMenu([sample, { ...sample, id: "below", protein: 14.9 }], "High protein").map(
        (item) => item.id,
      ),
    ).toEqual(["sample"]);
  });
  it("totals one serving of all Monday breakfast items", () => {
    const totals = mealTotals(getMenuItems("Monday", "Breakfast"));
    expect(totals.kcal).toBe(818);
    expect(totals.protein).toBeCloseTo(28.3);
    expect(totals.carbs).toBeCloseTo(103.6);
    expect(totals.fat).toBeCloseTo(31.9);
    expect(totals.fibre).toBeCloseTo(9);
  });
  it("empty selection totals are zero", () => {
    expect(mealTotals([])).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 });
  });
  it("defaults to the campus day and current meal", () => {
    expect(getMenuDefaults(new Date("2026-12-04T07:30:00Z"))).toMatchObject({
      day: "Friday",
      previewDay: "Friday",
      meal: "Lunch",
      tomorrow: false,
    });
  });
  it("defaults to the next meal between services", () => {
    expect(getMenuDefaults(new Date("2026-12-04T10:00:00Z"))).toMatchObject({
      day: "Friday",
      meal: "Evening Snacks",
    });
  });
  it("keeps today selected but previews tomorrow breakfast after dinner", () => {
    expect(getMenuDefaults(new Date("2026-12-06T17:00:00Z"))).toMatchObject({
      day: "Sunday",
      previewDay: "Monday",
      meal: "Breakfast",
      tomorrow: true,
    });
  });
});
