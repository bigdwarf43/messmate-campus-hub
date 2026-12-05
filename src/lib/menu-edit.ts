import type { DayName, FoodItem, MealName, MenuData } from "@/data/menu-types";

export function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

export function addDishToMeal(
  data: MenuData,
  day: DayName,
  meal: MealName,
  item: FoodItem,
): MenuData {
  const exists = data.items.some((i) => i.id === item.id);
  const current = data.schedule[day][meal];
  if (current.includes(item.id)) throw new Error(`${item.name} is already on this meal.`);
  return {
    items: exists ? data.items : [...data.items, item],
    schedule: {
      ...data.schedule,
      [day]: { ...data.schedule[day], [meal]: [...current, item.id] },
    },
  };
}

export function removeDishFromMeal(
  data: MenuData,
  day: DayName,
  meal: MealName,
  id: string,
): MenuData {
  const current = data.schedule[day][meal];
  if (current.length <= 1) throw new Error("A meal needs at least one dish.");
  return {
    items: data.items,
    schedule: {
      ...data.schedule,
      [day]: { ...data.schedule[day], [meal]: current.filter((x) => x !== id) },
    },
  };
}
