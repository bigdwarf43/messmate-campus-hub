export type Diet = "Veg" | "Egg" | "Non-Veg";
export type MealName = "Breakfast" | "Lunch" | "Evening Snacks" | "Dinner";
export type DayName =
  "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";
export type FoodItem = {
  id: string;
  name: string;
  serving: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  diet: Diet;
};
export type WeeklyMenu = Record<DayName, Record<MealName, readonly string[]>>;
export type MenuData = { items: readonly FoodItem[]; schedule: WeeklyMenu };
