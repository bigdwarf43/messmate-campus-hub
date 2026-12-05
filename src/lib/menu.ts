import { foodItems } from "@/data/food-items";
import { weeklyMenu } from "@/data/weekly-menu";
import type { DayName, MealName, FoodItem, MenuData } from "@/data/menu-types";
import { getMealStatus } from "./smms-config";
export const days: readonly DayName[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export type MenuFilter = "All" | "Veg only" | "Non-Veg" | "High protein";
export const defaultMenuData: MenuData = { items: foodItems, schedule: weeklyMenu };
export function getMenuItems(day: DayName, meal: MealName, data: MenuData = defaultMenuData): FoodItem[] {
  return data.schedule[day][meal].flatMap((id) => {
    const item = data.items.find((item) => item.id === id);
    return item ? [item] : [];
  });
}
export function getMenuDefaults(now: Date) {
  const status = getMealStatus(now);
  const today = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
  }).format(now);
  const day = days.find((day) => day === today) ?? "Monday";
  const nextIndex = (days.indexOf(day) + 1) % 7;
  return {
    day,
    previewDay: status.tomorrow ? (days[nextIndex] ?? "Monday") : day,
    meal: status.meal.name,
    tomorrow: status.tomorrow,
  };
}
export function getBadges(item: FoodItem) {
  const badges: string[] = [];
  if (item.protein >= 15) badges.push("High protein");
  if (item.fibre >= 6) badges.push("High fibre");
  if (item.kcal < 120) badges.push("Light");
  return badges;
}
export function filterMenu(items: readonly FoodItem[], filter: MenuFilter) {
  return items.filter(
    (item) =>
      filter === "All" ||
      (filter === "Veg only"
        ? item.diet === "Veg"
        : filter === "Non-Veg"
          ? item.diet === "Non-Veg"
          : item.protein >= 15),
  );
}
export function mealTotals(items: readonly FoodItem[]) {
  return items.reduce(
    (total, item) => ({
      kcal: total.kcal + item.kcal,
      protein: total.protein + item.protein,
      carbs: total.carbs + item.carbs,
      fat: total.fat + item.fat,
      fibre: total.fibre + item.fibre,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 },
  );
}
export function displayNumber(value: number) {
  return Number(value.toFixed(1)).toString();
}
