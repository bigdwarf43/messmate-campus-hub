import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { DayName, Diet, FoodItem, MealName } from "@/data/menu-types";
import { useMenuData } from "./menu-context";
import { addDishToMeal, slugify } from "@/lib/menu-edit";

const DIETS: Diet[] = ["Veg", "Egg", "Non-Veg"];
const emptyDraft = {
  name: "",
  serving: "1 serving",
  diet: "Veg" as Diet,
  kcal: "",
  protein: "",
  carbs: "",
  fat: "",
  fibre: "",
};

export function MealEditor({ day, meal }: { day: DayName; meal: MealName }) {
  const { data, updateMenu } = useMenuData();
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [existing, setExisting] = useState("");
  const [draft, setDraft] = useState(emptyDraft);
  const [error, setError] = useState("");
  const onMeal = new Set(data.schedule[day][meal]);
  const choices = [...data.items]
    .filter((item) => !onMeal.has(item.id))
    .sort((a, b) => a.name.localeCompare(b.name));

  const apply = (item: FoodItem) => {
    try {
      updateMenu(addDishToMeal(data, day, meal, item));
      setError("");
      toast.success(`${item.name} added to ${day} ${meal.toLowerCase()}`);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't add the dish.");
      return false;
    }
  };

  const addExisting = () => {
    const item = data.items.find((i) => i.id === existing);
    if (!item) return setError("Choose a dish to add.");
    if (apply(item)) setExisting("");
  };

  const addNew = () => {
    const name = draft.name.trim();
    if (!name) return setError("Enter the dish name.");
    const numbers = [draft.kcal, draft.protein, draft.carbs, draft.fat, draft.fibre].map((v) =>
      v.trim() === "" ? 0 : Number(v),
    );
    if (numbers.some((n) => !Number.isFinite(n) || n < 0 || n > 2000))
      return setError("Nutrition values must be numbers from 0 to 2,000 (leave blank for 0).");
    let id = slugify(name) || "dish";
    const clash = data.items.find((i) => i.id === id);
    if (clash && clash.name.toLowerCase() !== name.toLowerCase()) id = `${id}-${data.items.length}`;
    const item: FoodItem =
      clash && clash.name.toLowerCase() === name.toLowerCase()
        ? clash
        : {
            id,
            name,
            serving: draft.serving.trim() || "1 serving",
            diet: draft.diet,
            kcal: numbers[0] ?? 0,
            protein: numbers[1] ?? 0,
            carbs: numbers[2] ?? 0,
            fat: numbers[3] ?? 0,
            fibre: numbers[4] ?? 0,
          };
    if (apply(item)) setDraft(emptyDraft);
  };

  return (
    <section className="panel mt-5 p-4" aria-label="Add a dish">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-bold">
          <Plus size={16} className="text-primary" />
          Add a dish to {day}’s {meal.toLowerCase()}
        </h3>
        <div className="flex gap-1 rounded-lg bg-muted p-1" role="group" aria-label="Dish source">
          <Button
            size="sm"
            variant={mode === "existing" ? "default" : "ghost"}
            aria-pressed={mode === "existing"}
            onClick={() => setMode("existing")}
          >
            From menu list
          </Button>
          <Button
            size="sm"
            variant={mode === "new" ? "default" : "ghost"}
            aria-pressed={mode === "new"}
            onClick={() => setMode("new")}
          >
            New dish
          </Button>
        </div>
      </div>
      {mode === "existing" ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <select
            className="form-select min-w-56 flex-1"
            value={existing}
            onChange={(e) => setExisting(e.target.value)}
            aria-label="Dish"
          >
            <option value="">Choose a dish…</option>
            {choices.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {item.diet} · {item.kcal} kcal
              </option>
            ))}
          </select>
          <Button onClick={addExisting}>Add</Button>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <label className="text-xs text-muted-foreground sm:col-span-2">
            Dish name
            <input
              className="form-select mt-1"
              value={draft.name}
              maxLength={100}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </label>
          <label className="text-xs text-muted-foreground">
            Serving
            <input
              className="form-select mt-1"
              value={draft.serving}
              maxLength={80}
              onChange={(e) => setDraft({ ...draft, serving: e.target.value })}
            />
          </label>
          <label className="text-xs text-muted-foreground">
            Diet
            <select
              className="form-select mt-1"
              value={draft.diet}
              onChange={(e) => setDraft({ ...draft, diet: e.target.value as Diet })}
            >
              {DIETS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          {(
            [
              ["kcal", "Calories (kcal)"],
              ["protein", "Protein (g)"],
              ["carbs", "Carbs (g)"],
              ["fat", "Fat (g)"],
              ["fibre", "Fibre (g)"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="text-xs text-muted-foreground">
              {label}
              <input
                className="form-select mt-1"
                type="number"
                min={0}
                step={0.1}
                inputMode="decimal"
                value={draft[key]}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
              />
            </label>
          ))}
          <div className="flex items-end">
            <Button className="w-full" onClick={addNew}>
              Add dish
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p className="mt-3 text-xs font-medium text-destructive" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
