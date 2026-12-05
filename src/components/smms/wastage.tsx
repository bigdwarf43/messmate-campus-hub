import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ChefHat,
  ClipboardList,
  Info,
  Leaf,
  Lock,
  Scale,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { MealName } from "@/data/menu-types";
import { meals, messes } from "@/lib/smms-config";
import { atCampusMinute, type MessId } from "@/lib/simulation";
import { shiftDate } from "@/lib/insights";
import {
  WASTAGE_DAYS,
  dailySeries,
  dishWaste,
  filterRecords,
  prepSuggestions,
  validateStaffLog,
  wastageKpis,
  type WastageFilter,
} from "@/lib/wastage";
import { useSession } from "./session";
import { useSimulation } from "./simulation-context";
import { useDemoData } from "./demo-data-context";
import { useMenuData } from "./menu-context";
import { ClockLabel } from "./demo-controls";

const kg = (value: number) => `${value.toLocaleString("en-IN", { maximumFractionDigits: 1 })} kg`;
function shortDate(date: string) {
  return atCampusMinute(date, 720).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function Kpi({
  icon: Icon,
  label,
  value,
  change,
  changeLabel,
  goodWhenDown = true,
}: {
  icon: typeof Leaf;
  label: string;
  value: string;
  change?: number;
  changeLabel?: string;
  goodWhenDown?: boolean;
}) {
  const down = (change ?? 0) < 0;
  const good = goodWhenDown ? down : !down;
  return (
    <div className="panel p-5">
      <span className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon size={15} className="text-primary" />
        {label}
      </span>
      <p className="mt-3 font-display text-2xl font-bold text-primary">{value}</p>
      {change !== undefined && (
        <p
          className={`mt-1 flex items-center gap-0.5 text-[11px] font-medium ${good ? "text-low" : "text-full"}`}
        >
          {down ? <ArrowDownRight size={13} /> : <ArrowUpRight size={13} />}
          {changeLabel}
        </p>
      )}
    </div>
  );
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1" role="group" aria-label={label}>
      {options.map((o) => (
        <Button
          key={o.id}
          size="sm"
          variant={value === o.id ? "default" : "ghost"}
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </Button>
      ))}
    </div>
  );
}

function StaffForm({ todayKey }: { todayKey: string }) {
  const { now } = useSimulation();
  const { addStaffLog, staffLogs } = useDemoData();
  const [form, setForm] = useState({
    date: todayKey,
    meal: "Lunch",
    messId: "phase-5",
    prepared: "",
    wasted: "",
  });
  const [error, setError] = useState("");
  const dates = Array.from({ length: WASTAGE_DAYS }, (_, i) => shiftDate(todayKey, -i));
  const prepared = Number(form.prepared);
  const wasted = Number(form.wasted);
  const consumed = form.prepared && form.wasted && prepared >= wasted ? prepared - wasted : null;

  const save = () => {
    const check = validateStaffLog(form, todayKey, now?.getTime() ?? Date.now());
    if (!check.ok) return setError(check.reason);
    addStaffLog(check.log);
    setError("");
    setForm({ ...form, prepared: "", wasted: "" });
    toast.success("Quantities saved", {
      description: `${check.log.meal} · ${messes.find((m) => m.id === check.log.messId)?.name} · ${shortDate(check.log.date)}`,
    });
  };

  return (
    <section className="panel p-5 sm:p-6" aria-label="Log today's quantities">
      <h3 className="flex items-center gap-2 text-base font-bold">
        <ClipboardList size={18} className="text-primary" />
        Log today’s quantities
        <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-medium text-moderate">
          STAFF
        </span>
      </h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <label className="text-xs font-medium text-muted-foreground">
          Mess
          <select
            className="form-select mt-2"
            value={form.messId}
            onChange={(e) => setForm({ ...form, messId: e.target.value })}
          >
            {messes.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-muted-foreground">
          Meal
          <select
            className="form-select mt-2"
            value={form.meal}
            onChange={(e) => setForm({ ...form, meal: e.target.value })}
          >
            {meals.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-muted-foreground">
          Date
          <select
            className="form-select mt-2"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
          >
            {dates.map((d, i) => (
              <option key={d} value={d}>
                {i === 0 ? `Today · ${shortDate(d)}` : shortDate(d)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-muted-foreground">
          Prepared (kg)
          <input
            className="form-select mt-2"
            type="number"
            min={0}
            step={0.1}
            inputMode="decimal"
            value={form.prepared}
            onChange={(e) => setForm({ ...form, prepared: e.target.value })}
          />
        </label>
        <label className="text-xs font-medium text-muted-foreground">
          Wasted (kg)
          <input
            className="form-select mt-2"
            type="number"
            min={0}
            step={0.1}
            inputMode="decimal"
            value={form.wasted}
            onChange={(e) => setForm({ ...form, wasted: e.target.value })}
          />
        </label>
        <div className="text-xs font-medium text-muted-foreground">
          Consumed (computed)
          <p className="mt-2 flex h-10 items-center rounded-lg bg-muted px-3 text-sm font-semibold text-foreground">
            {consumed !== null ? kg(Math.round(consumed * 10) / 10) : "–"}
          </p>
        </div>
      </div>
      {error && (
        <p className="mt-3 text-xs font-medium text-destructive" role="alert">
          {error}
        </p>
      )}
      <Button className="mt-4" onClick={save}>
        Save quantities
      </Button>
      {staffLogs.length > 0 && (
        <div className="mt-6 border-t pt-4">
          <p className="text-xs font-medium text-muted-foreground">Recently logged</p>
          <ul className="mt-2 divide-y text-xs">
            {[...staffLogs]
              .reverse()
              .slice(0, 5)
              .map((log) => (
                <li
                  key={`${log.createdAt}-${log.messId}-${log.meal}`}
                  className="flex flex-wrap justify-between gap-2 py-2"
                >
                  <span>
                    {shortDate(log.date)} · {log.meal} ·{" "}
                    {messes.find((m) => m.id === log.messId)?.name}
                  </span>
                  <span className="text-muted-foreground">
                    {kg(log.prepared)} prepared · {kg(log.wasted)} wasted
                  </span>
                </li>
              ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function WastagePage() {
  const { session } = useSession();
  const { history, feedback, wastage, todayKey } = useDemoData();
  const { data: menu } = useMenuData();
  const [filter, setFilter] = useState<WastageFilter>({ meal: "all", messId: "all" });

  const kpis = useMemo(
    () => (todayKey ? wastageKpis(wastage, todayKey) : null),
    [wastage, todayKey],
  );
  const series = useMemo(
    () =>
      dailySeries(filterRecords(wastage, filter)).map((d) => ({ ...d, label: shortDate(d.date) })),
    [wastage, filter],
  );
  const dishes = useMemo(() => dishWaste(wastage, feedback, menu), [wastage, feedback, menu]);
  const suggestions = useMemo(
    () => (todayKey ? prepSuggestions(wastage, history, dishes, menu, todayKey) : []),
    [wastage, history, dishes, menu, todayKey],
  );

  if (!todayKey || !kpis)
    return <div className="py-8 text-sm text-muted-foreground">Loading wastage data…</div>;
  const totalSaving = suggestions.reduce((a, s) => a + s.savedKg, 0);
  const reviewCount = dishes.filter((d) => d.review).length;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Wastage</h1>
          <p className="mt-3 text-sm text-muted-foreground">Every plate counts.</p>
        </div>
        <ClockLabel />
      </div>

      <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="This week">
        <Kpi
          icon={Trash2}
          label="Food wasted this week"
          value={kg(Math.round(kpis.wastedKg))}
          change={kpis.wastedChange}
          changeLabel={`${Math.abs(kpis.wastedChange).toFixed(0)}% vs last week`}
        />
        <Kpi
          icon={Scale}
          label="Waste per diner"
          value={`${Math.round(kpis.perDinerGrams)} g`}
          change={kpis.perDinerChange}
          changeLabel={`${Math.abs(kpis.perDinerChange).toFixed(0)}% vs last week`}
        />
        <Kpi
          icon={Leaf}
          label="Waste percentage"
          value={`${kpis.wastePercent.toFixed(1)}%`}
          change={kpis.percentChange}
          changeLabel={`${Math.abs(kpis.percentChange).toFixed(1)} pts vs last week`}
        />
        <Kpi icon={ChefHat} label="Possible saving tomorrow" value={kg(Math.round(totalSaving))} />
      </section>

      <section className="panel mt-6 p-5 sm:p-6" aria-label="Consumed vs wasted per day">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold">Consumed vs wasted · last 14 days</h2>
          <div className="flex flex-wrap gap-2">
            <Segmented
              label="Meal filter"
              value={filter.meal}
              options={
                [
                  { id: "all", label: "All meals" },
                  ...meals.map((m) => ({
                    id: m.name,
                    label: m.name === "Evening Snacks" ? "Snacks" : m.name,
                  })),
                ] as { id: MealName | "all"; label: string }[]
              }
              onChange={(meal) => setFilter({ ...filter, meal })}
            />
            <Segmented
              label="Mess filter"
              value={filter.messId}
              options={
                [
                  { id: "all", label: "All messes" },
                  ...messes.map((m) => ({
                    id: m.id,
                    label: m.short === "P5" ? "Phase 5" : m.name,
                  })),
                ] as { id: MessId | "all"; label: string }[]
              }
              onChange={(messId) => setFilter({ ...filter, messId })}
            />
          </div>
        </div>
        <div className="mt-5 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={series} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={8}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `${v}`}
                unit=" kg"
                width={64}
              />
              <Tooltip
                cursor={{ fill: "var(--muted)" }}
                formatter={(value: number, name: string) => [
                  kg(value),
                  name === "consumed" ? "Consumed" : "Wasted",
                ]}
                contentStyle={{ borderRadius: 10, border: "1px solid var(--border)", fontSize: 12 }}
              />
              <Legend
                formatter={(v: string) => (v === "consumed" ? "Consumed" : "Wasted")}
                wrapperStyle={{ fontSize: 12 }}
              />
              <Bar
                dataKey="consumed"
                stackId="food"
                fill="var(--primary)"
                isAnimationActive={false}
              />
              <Bar
                dataKey="wasted"
                stackId="food"
                fill="var(--high)"
                radius={[5, 5, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_1fr]">
        <section className="panel min-w-0 p-5 sm:p-6" aria-label="Most wasted dishes">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">Most wasted dishes</h2>
            {reviewCount > 0 && (
              <span className="flex items-center gap-1 text-[11px] text-high">
                <AlertTriangle size={13} />
                {reviewCount} need a review
              </span>
            )}
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="border-b text-left text-[11px] text-muted-foreground">
                  <th className="pb-2 font-medium">Dish</th>
                  <th className="pb-2 text-right font-medium">Avg waste</th>
                  <th className="pb-2 text-right font-medium">Avg rating</th>
                  <th className="pb-2 pl-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {dishes.slice(0, 10).map((dish) => (
                  <tr key={dish.id} className={dish.review ? "bg-accent/40" : ""}>
                    <td className="py-2.5 pr-2">{dish.name}</td>
                    <td className="py-2.5 text-right tabular-nums">
                      {dish.wastePercent.toFixed(1)}%
                    </td>
                    <td className="py-2.5 text-right tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        {dish.rating.toFixed(1)}
                        <Star size={12} className="fill-saffron text-saffron" />
                      </span>
                    </td>
                    <td className="py-2.5 pl-3">
                      {dish.review ? (
                        <span className="review-flag">Review recipe or portion</span>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">Monitor</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
            Dish-level waste is estimated from each meal’s total waste and student feedback.
          </p>
        </section>

        <section
          className="panel min-w-0 p-5 sm:p-6"
          aria-label="Tomorrow's preparation suggestion"
        >
          <h2 className="flex items-center gap-2 text-base font-bold">
            <ChefHat size={18} className="text-primary" />
            Tomorrow’s preparation suggestion
          </h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {shortDate(shiftDate(todayKey, 1))} · expected diners × recent consumption per diner +
            5% buffer
          </p>
          <div className="mt-4 divide-y">
            {suggestions.map((s) => (
              <div key={s.meal} className="py-3.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold">{s.meal}</p>
                  <p className="text-sm">
                    <span className="font-bold text-primary">{kg(s.suggestedKg)}</span>{" "}
                    <span className="text-xs text-muted-foreground">vs usual {kg(s.usualKg)}</span>
                  </p>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  ~{s.expectedDiners.toLocaleString("en-IN")} diners ·{" "}
                  {Math.round(s.perDinerKg * 1000)} g eaten per diner ·{" "}
                  <span className="font-medium text-low">save ~{kg(s.savedKg)}</span>
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {s.byMess
                    .map((m) => `${m.name.replace(" Mess", "")} ${kg(m.suggestedKg)}`)
                    .join(" · ")}
                </p>
                {s.lowRated.length > 0 && (
                  <p className="mt-1 flex items-start gap-1 text-[11px] text-high">
                    <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                    Reduced slightly for low-rated: {s.lowRated.join(", ")}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-6">
        {session?.role === "Mess Staff" ? (
          <StaffForm todayKey={todayKey} />
        ) : (
          <div className="panel flex items-start gap-3 p-5 text-sm">
            <Lock size={17} className="mt-0.5 shrink-0 text-muted-foreground" />
            <div>
              <p className="font-semibold">Mess staff log daily quantities here</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Switch to “Mess Staff” in the profile menu (top right) to see the logging form.
              </p>
            </div>
          </div>
        )}
      </div>

      <p className="mt-6 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
        <Info size={15} className="mt-0.5 shrink-0 text-primary" />
        In production, quantities would be entered by mess staff daily. Forecasts improve as real
        data builds up.
      </p>
    </>
  );
}
