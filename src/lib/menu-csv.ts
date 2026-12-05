import { meals } from "@/lib/smms-config";
import { days } from "@/lib/menu";
import type { DayName, Diet, FoodItem, MealName, MenuData } from "@/data/menu-types";

export const MENU_CSV_HEADERS = [
  "day",
  "meal",
  "item_id",
  "name",
  "serving",
  "kcal",
  "protein",
  "carbs",
  "fat",
  "fibre",
  "diet",
] as const;

function csvCell(value: string | number) {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function menuToCsv(data: MenuData) {
  const rows: (string | number)[][] = [[...MENU_CSV_HEADERS]];
  for (const day of days) {
    for (const meal of meals) {
      for (const id of data.schedule[day][meal.name]) {
        const item = data.items.find((candidate) => candidate.id === id);
        if (!item) throw new Error(`Menu item "${id}" has no nutrition details.`);
        rows.push([
          day,
          meal.name,
          item.id,
          item.name,
          item.serving,
          item.kcal,
          item.protein,
          item.carbs,
          item.fat,
          item.fibre,
          item.diet,
        ]);
      }
    }
  }
  return `${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}

export function parseCsvRows(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else quoted = false;
      } else field += char;
    } else if (char === '"' && field === "") quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") field += char;
  }
  if (quoted) throw new Error("The CSV has an unfinished quoted field.");
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((row) => row.some((cell) => cell.trim() !== ""));
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

function sameItem(a: FoodItem, b: FoodItem) {
  return (
    a.name === b.name &&
    a.serving === b.serving &&
    a.kcal === b.kcal &&
    a.protein === b.protein &&
    a.carbs === b.carbs &&
    a.fat === b.fat &&
    a.fibre === b.fibre &&
    a.diet === b.diet
  );
}

type MutableWeeklyMenu = Record<DayName, Record<MealName, string[]>>;

export function parseMenuCsv(text: string): MenuData {
  if (text.length > 1_000_000) throw new Error("The CSV must be smaller than 1 MB.");
  const rows = parseCsvRows(text);
  const header = rows[0]?.map((cell) => cell.trim());
  if (!header || !MENU_CSV_HEADERS.every((name, index) => header[index] === name))
    throw new Error(`Use the exported CSV columns: ${MENU_CSV_HEADERS.join(", ")}.`);
  if (rows.length > 2001) throw new Error("The CSV can contain at most 2,000 menu rows.");

  const schedule = Object.fromEntries(
    days.map((day) => [
      day,
      Object.fromEntries(meals.map((meal) => [meal.name, [] as string[]])),
    ]),
  ) as MutableWeeklyMenu;
  const itemById = new Map<string, FoodItem>();

  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex];
    if (!row || row.length !== MENU_CSV_HEADERS.length)
      throw new Error(`Row ${rowIndex + 1} must have ${MENU_CSV_HEADERS.length} columns.`);
    const [day = "", meal = "", rawId = "", name = "", serving = "", kcalText = "", proteinText = "", carbsText = "", fatText = "", fibreText = "", diet = ""] =
      row.map((cell) => cell.trim());
    if (!days.some((candidate) => candidate === day))
      throw new Error(`Row ${rowIndex + 1}: unknown day "${day}".`);
    if (!meals.some((candidate) => candidate.name === meal))
      throw new Error(`Row ${rowIndex + 1}: unknown meal "${meal}".`);
    if (!name || name.length > 100)
      throw new Error(`Row ${rowIndex + 1}: dish name must be 1–100 characters.`);
    if (!serving || serving.length > 80)
      throw new Error(`Row ${rowIndex + 1}: serving must be 1–80 characters.`);
    if (!(["Veg", "Egg", "Non-Veg"] as const).includes(diet as Diet))
      throw new Error(`Row ${rowIndex + 1}: diet must be Veg, Egg or Non-Veg.`);
    const id = rawId || slugify(name);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))
      throw new Error(`Row ${rowIndex + 1}: item_id must use lowercase letters, numbers and hyphens.`);
    const numbers = [kcalText, proteinText, carbsText, fatText, fibreText].map(Number);
    if (
      [kcalText, proteinText, carbsText, fatText, fibreText].some((value) => value === "") ||
      numbers.some((value) => !Number.isFinite(value) || value < 0 || value > 2000)
    )
      throw new Error(`Row ${rowIndex + 1}: nutrition values must be numbers from 0 to 2,000.`);
    const item: FoodItem = {
      id,
      name,
      serving,
      kcal: numbers[0] ?? 0,
      protein: numbers[1] ?? 0,
      carbs: numbers[2] ?? 0,
      fat: numbers[3] ?? 0,
      fibre: numbers[4] ?? 0,
      diet: diet as Diet,
    };
    const existing = itemById.get(id);
    if (existing && !sameItem(existing, item))
      throw new Error(`Row ${rowIndex + 1}: item_id "${id}" has conflicting dish details.`);
    if (!existing) itemById.set(id, item);
    const mealItems = schedule[day as DayName][meal as MealName];
    if (mealItems.includes(id))
      throw new Error(`Row ${rowIndex + 1}: "${id}" appears twice in ${day} ${meal}.`);
    mealItems.push(id);
  }

  for (const day of days)
    for (const meal of meals)
      if (!schedule[day][meal.name].length)
        throw new Error(`${day} ${meal.name} needs at least one dish.`);
  return { items: [...itemById.values()], schedule };
}
