import { describe, expect, it } from "vitest";
import { defaultMenuData } from "@/lib/menu";
import { menuToCsv, parseMenuCsv } from "@/lib/menu-csv";
import { addDishToMeal, removeDishFromMeal, slugify } from "@/lib/menu-edit";

const newDish = {
  id: "kerala-parotta",
  name: "Kerala parotta",
  serving: "2 pcs",
  kcal: 340,
  protein: 7,
  carbs: 48,
  fat: 13,
  fibre: 2,
  diet: "Veg" as const,
};

describe("Menu editing", () => {
  it("adds a new dish to one meal and keeps the CSV round trip valid", () => {
    const next = addDishToMeal(defaultMenuData, "Monday", "Dinner", newDish);
    expect(next.schedule.Monday.Dinner.at(-1)).toBe("kerala-parotta");
    expect(next.schedule.Tuesday.Dinner).toEqual(defaultMenuData.schedule.Tuesday.Dinner);
    expect(parseMenuCsv(menuToCsv(next)).schedule.Monday.Dinner).toContain("kerala-parotta");
  });
  it("reuses an existing dish without duplicating its nutrition entry", () => {
    const egg = defaultMenuData.items.find((i) => i.id === "boiled-egg");
    if (!egg) throw new Error("missing egg");
    const next = addDishToMeal(defaultMenuData, "Monday", "Dinner", egg);
    expect(next.items).toHaveLength(defaultMenuData.items.length);
  });
  it("refuses duplicates on the same meal", () => {
    const first = defaultMenuData.schedule.Monday.Lunch[0] ?? "";
    const item = defaultMenuData.items.find((i) => i.id === first);
    if (!item) throw new Error("missing item");
    expect(() => addDishToMeal(defaultMenuData, "Monday", "Lunch", item)).toThrow(/already/);
  });
  it("removes a dish but never empties a meal", () => {
    const next = removeDishFromMeal(defaultMenuData, "Monday", "Lunch", "fish-curry");
    expect(next.schedule.Monday.Lunch).not.toContain("fish-curry");
    const single = {
      ...defaultMenuData,
      schedule: {
        ...defaultMenuData.schedule,
        Monday: { ...defaultMenuData.schedule.Monday, "Evening Snacks": ["samosa"] },
      },
    };
    expect(() => removeDishFromMeal(single, "Monday", "Evening Snacks", "samosa")).toThrow(
      /at least one/,
    );
  });
  it("slugifies dish names into ids", () => {
    expect(slugify("Coriander Mint & Khajur Chutney")).toBe("coriander-mint-and-khajur-chutney");
  });
});
