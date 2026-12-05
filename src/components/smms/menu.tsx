import { useEffect, useState } from "react";
import {
  Clock,
  ChevronDown,
  Leaf,
  Flame,
  ArrowUpRight,
  Utensils,
  Pencil,
  X,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import type { DayName, MealName, FoodItem } from "@/data/menu-types";
import { meals } from "@/lib/smms-config";
import { useSimulation } from "./simulation-context";
import { ClockLabel } from "./demo-controls";
import { useMenuData } from "./menu-context";
import { useSession } from "./session";
import { MenuCsvEditor } from "./menu-csv-editor";
import { MealEditor } from "./menu-editor";
import { removeDishFromMeal } from "@/lib/menu-edit";
import {
  days,
  getMenuDefaults,
  getMenuItems,
  filterMenu,
  getBadges,
  mealTotals,
  displayNumber,
  type MenuFilter,
} from "@/lib/menu";
export function DietBadge({ diet }: { diet: FoodItem["diet"] }) {
  return (
    <span
      className={`diet-badge diet-${diet === "Veg" ? "veg" : diet === "Egg" ? "egg" : "nonveg"}`}
    >
      <span className="diet-symbol">
        <span />
      </span>
      {diet}
    </span>
  );
}
const nutrients = [
  { key: "protein", label: "Protein", max: 30 },
  { key: "carbs", label: "Carbs", max: 60 },
  { key: "fat", label: "Fat", max: 30 },
  { key: "fibre", label: "Fibre", max: 10 },
] as const;
function FoodCard({ item, onRemove }: { item: FoodItem; onRemove?: (() => void) | undefined }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <article className="panel relative overflow-hidden">
      {onRemove && (
        <Button
          variant="outline"
          size="icon"
          className="absolute top-3 right-12 z-10 h-8 w-8 text-destructive"
          onClick={onRemove}
          aria-label={`Remove ${item.name} from this meal`}
        >
          <X />
        </Button>
      )}
      <Button
        variant="ghost"
        className="food-card-trigger"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        aria-controls={`nutrition-${item.id}`}
        aria-label={`${item.name}, ${item.kcal} kcal`}
      >
        <div className="flex w-full items-start justify-between gap-3">
          <DietBadge diet={item.diet} />
          <ChevronDown className={expanded ? "rotate-180 text-primary" : "text-muted-foreground"} />
        </div>
        <h3 className="mt-4 text-base font-bold leading-6">{item.name}</h3>
        <p className="mt-1 text-xs text-muted-foreground">{item.serving}</p>
        <div className="mt-5 flex items-center gap-1.5 text-sm font-semibold">
          <Flame size={15} className="text-saffron" />
          {item.kcal}
          <span className="text-xs font-normal text-muted-foreground">kcal</span>
        </div>
        <div className="mt-3 flex min-h-5 flex-wrap gap-1.5">
          {getBadges(item).map((badge) => (
            <span key={badge} className="nutrition-badge">
              {badge}
            </span>
          ))}
        </div>
      </Button>
      {expanded && (
        <div id={`nutrition-${item.id}`} className="space-y-3 border-t px-5 py-5">
          {nutrients.map((n) => (
            <div key={n.key}>
              <div className="mb-1.5 flex justify-between text-xs">
                <span className="text-muted-foreground">{n.label}</span>
                <strong className="font-medium">{displayNumber(item[n.key])} g</strong>
              </div>
              <progress
                className={`nutrition-bar nutrient-${n.key}`}
                value={item[n.key]}
                max={n.max}
                aria-label={`${n.label}: ${item[n.key]} grams`}
              />
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
export function MenuPage() {
  const { now } = useSimulation();
  const { data, updateMenu, customized } = useMenuData();
  const { session } = useSession();
  const staff = session?.role === "Mess Staff";
  const [editing, setEditing] = useState(false);
  const [selection, setSelection] = useState<{ day: DayName; meal: MealName } | null>(null);
  const [filter, setFilter] = useState<MenuFilter>("All");
  const defaults = now ? getMenuDefaults(now) : null;
  const clockDay = defaults?.day;
  const clockMeal = defaults?.meal;
  useEffect(() => {
    if (clockDay && clockMeal) {
      setSelection({ day: clockDay, meal: clockMeal });
      setFilter("All");
    }
  }, [clockDay, clockMeal]);
  if (!selection)
    return <div className="py-8 text-sm text-muted-foreground">Loading campus menu…</div>;
  const items = getMenuItems(selection.day, selection.meal, data);
  const remove = (item: FoodItem) => {
    try {
      updateMenu(removeDishFromMeal(data, selection.day, selection.meal, item.id));
      toast.success(`${item.name} removed`);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Couldn't remove the dish.");
    }
  };
  const visible = filterMenu(items, filter);
  const totals = mealTotals(items);
  const timing = meals.find((meal) => meal.name === selection.meal);
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Menu</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            A fresh look at what’s on your plate.
          </p>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-2 text-xs text-primary">
            <Utensils size={15} />
            Common menu · All three messes
            {customized && (
              <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] text-moderate">
                Edited
              </span>
            )}
          </span>
          {staff && (
            <Button
              size="sm"
              variant={editing ? "default" : "outline"}
              aria-pressed={editing}
              onClick={() => setEditing(!editing)}
            >
              {editing ? <Check /> : <Pencil />}
              {editing ? "Done editing" : "Edit menu"}
            </Button>
          )}
        </div>
      </div>
      {staff && editing && <MenuCsvEditor />}
      <div className="mt-4">
        <ClockLabel />
      </div>
      <div className="day-tabs mt-8" role="tablist" aria-label="Day">
        {days.map((day) => (
          <Button
            key={day}
            variant={day === selection.day ? "default" : "ghost"}
            className="h-11 flex-1 px-2"
            role="tab"
            aria-selected={day === selection.day}
            onClick={() => {
              setSelection({ ...selection, day });
              setFilter("All");
            }}
          >
            {day.slice(0, 3)}
          </Button>
        ))}
      </div>
      <div role="tablist" aria-label="Meal" className="meal-tabs mt-5">
        {meals.map((meal) => (
          <Button
            key={meal.name}
            variant="ghost"
            role="tab"
            aria-selected={meal.name === selection.meal}
            className={`meal-tab ${meal.name === selection.meal ? "selected" : ""}`}
            onClick={() => {
              setSelection({ ...selection, meal: meal.name });
              setFilter("All");
            }}
          >
            {meal.name}
          </Button>
        ))}
      </div>
      <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">
          {selection.day}’s {selection.meal.toLowerCase()}
        </h2>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Clock size={14} />
          {timing?.start} – {timing?.end} IST
        </span>
      </div>
      <div
        className="mt-5 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Diet and nutrition filters"
      >
        {(["All", "Veg only", "Non-Veg", "High protein"] as const).map((value) => (
          <Button
            key={value}
            variant={filter === value ? "secondary" : "outline"}
            size="sm"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {value === "Veg only" && <Leaf />}
            {value}
          </Button>
        ))}
        <span className="ml-auto text-xs text-muted-foreground">
          {visible.length} {visible.length === 1 ? "item" : "items"}
        </span>
      </div>
      <div
        className="mt-5 grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3"
        aria-label="Food items"
      >
        {visible.map((item) => (
          <FoodCard
            key={`${selection.day}-${selection.meal}-${item.id}`}
            item={item}
            onRemove={staff && editing ? () => remove(item) : undefined}
          />
        ))}
      </div>
      {staff && editing && <MealEditor day={selection.day} meal={selection.meal} />}
      {!staff && (
        <p className="mt-4 text-[11px] text-muted-foreground">
          Mess staff can edit the menu: switch to “Mess Staff” in the profile menu.
        </p>
      )}
      {!visible.length && (
        <div className="py-14 text-center">
          <Leaf className="mx-auto mb-3 text-primary" />
          <p className="text-sm text-muted-foreground">
            No {filter.toLowerCase()} items in this meal.
          </p>
          <Button variant="link" onClick={() => setFilter("All")}>
            Show all items
          </Button>
        </div>
      )}
      <section className="meal-total mt-8" aria-label="Meal total">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-primary">
            <Utensils size={19} />
            Meal total
          </h2>
          <span className="text-xs text-muted-foreground">
            One serving of every item · {items.length} items
          </span>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-5 sm:grid-cols-5">
          {(
            [
              { key: "kcal", label: "Calories", unit: "kcal" },
              ...nutrients.map((n) => ({ key: n.key, label: n.label, unit: "g" })),
            ] as const
          ).map((n) => (
            <div key={n.key}>
              <p className="text-xs text-muted-foreground">{n.label}</p>
              <p className="mt-2 font-display text-xl font-bold text-primary">
                {displayNumber(totals[n.key])}
                <span className="ml-1 text-xs font-normal">{n.unit}</span>
              </p>
            </div>
          ))}
        </div>
        <p className="mt-5 border-t pt-4 text-[11px] leading-5 text-muted-foreground">
          Estimates per standard serving. Actual values vary with portion and recipe.
        </p>
      </section>
    </>
  );
}
export function MenuPreview({ now }: { now: Date | null }) {
  const { data } = useMenuData();
  if (!now) return null;
  const defaults = getMenuDefaults(now);
  const preview = getMenuItems(defaults.previewDay, defaults.meal, data).slice(0, 5);
  return (
    <section className="mt-8" aria-label="Today's menu">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">
            {defaults.tomorrow ? "Tomorrow’s menu" : "Today’s menu"}
          </h2>
          <p className="mt-2 text-xs text-muted-foreground">
            {defaults.meal} · Common to all three messes
          </p>
        </div>
        <Button variant="link" asChild>
          <Link to="/menu">
            Full menu
            <ArrowUpRight />
          </Link>
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {preview.map((item) => (
          <article key={item.id} className="panel p-4">
            <DietBadge diet={item.diet} />
            <h3 className="mt-3 text-sm font-semibold">{item.name}</h3>
            <div className="mt-2 flex justify-between gap-2 text-xs text-muted-foreground">
              <span>{item.serving}</span>
              <span className="shrink-0 font-medium text-foreground">{item.kcal} kcal</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
