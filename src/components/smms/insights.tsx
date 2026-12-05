import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CalendarClock,
  Info,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
  Users,
  Utensils,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { meals, messes } from "@/lib/smms-config";
import { campusMinute, timeMinutes, type CrowdLevel } from "@/lib/simulation";
import {
  WEEKDAYS,
  bestTimesToday,
  formatMinute,
  heatmap,
  mealSlots,
  predictWeekday,
  summaryStats,
  weekdayIndex,
  type MessFilter,
  type SlotPrediction,
} from "@/lib/insights";
import { useSimulation } from "./simulation-context";
import { useDemoData } from "./demo-data-context";
import { ClockLabel } from "./demo-controls";

const FILTERS: { id: MessFilter; label: string }[] = [
  { id: "all", label: "All messes" },
  ...messes.map((m) => ({ id: m.id as MessFilter, label: m.name })),
];
const messName = (id: string) => messes.find((m) => m.id === id)?.name ?? id;
const levelClass = (level: CrowdLevel) => `crowd-${level.toLowerCase()}`;

function LevelBadge({ level }: { level: CrowdLevel }) {
  return (
    <span className={`crowd-badge ${levelClass(level)}`}>
      <span />
      {level}
    </span>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="panel p-5">
      <span className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon size={15} className="text-primary" />
        {label}
      </span>
      <p className="mt-3 font-display text-xl font-bold text-primary">{value}</p>
      <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>
    </div>
  );
}

function Heatmap({ rows, today }: { rows: ReturnType<typeof heatmap>; today: number }) {
  const slots = mealSlots();
  const [detail, setDetail] = useState<{ day: string; cell: SlotPrediction } | null>(null);
  const columns = `72px repeat(${slots.length}, minmax(18px, 1fr))`;
  return (
    <div>
      <div className="heatmap-scroll">
        <div
          className="heatmap"
          style={{ gridTemplateColumns: columns }}
          role="grid"
          aria-label="Average crowd by weekday and time"
        >
          <div />
          {meals.map((meal) => {
            const count = slots.filter((s) => s.meal === meal.name).length;
            return (
              <div key={meal.name} className="heatmap-meal" style={{ gridColumn: `span ${count}` }}>
                {meal.name === "Evening Snacks" ? "Snacks" : meal.name}
              </div>
            );
          })}
          {rows.map((row, index) => (
            <div key={row.weekday} className="contents" role="row">
              <div className={`heatmap-day ${index === today ? "today" : ""}`} role="rowheader">
                {row.weekday.slice(0, 3)}
                {index === today && <span className="sr-only"> (today)</span>}
              </div>
              {row.cells.map((cell) => {
                const label = `${row.weekday} ${cell.slot.label}: ${Math.round(cell.percentage)}% full, ${cell.level}`;
                return (
                  <div
                    key={cell.slot.start}
                    role="gridcell"
                    tabIndex={-1}
                    title={label}
                    aria-label={label}
                    className={`heatmap-cell ${levelClass(cell.level)} ${cell.slot.start === timeMinutes(meals.find((m) => m.name === cell.slot.meal)?.start ?? "00:00") ? "meal-start" : ""}`}
                    style={
                      {
                        "--intensity": `${Math.round(12 + cell.percentage * 0.88)}%`,
                      } as React.CSSProperties
                    }
                    onMouseEnter={() => setDetail({ day: row.weekday, cell })}
                    onClick={() => setDetail({ day: row.weekday, cell })}
                  />
                );
              })}
            </div>
          ))}
          <div />
          {slots.map((slot, i) => (
            <div key={slot.start} className="heatmap-time">
              {slot.start % 60 === 0 || slots[i - 1]?.meal !== slot.meal
                ? formatMinute(slot.start)
                : ""}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <p className="min-h-5 text-muted-foreground" aria-live="polite">
          {detail ? (
            <>
              <strong className="text-foreground">
                {detail.day} · {detail.cell.slot.label}
              </strong>{" "}
              · average {Math.round(detail.cell.percentage)}% full ·{" "}
              <LevelBadge level={detail.cell.level} />
            </>
          ) : (
            "Hover or tap a cell to see the average for that time."
          )}
        </p>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
          {(["Low", "Moderate", "High", "Full"] as const).map((level) => (
            <span key={level} className={`flex items-center gap-1.5 ${levelClass(level)}`}>
              <span className="legend-swatch" />
              {level}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function InsightsPage() {
  const { now, board, settings } = useSimulation();
  const { history, todayKey } = useDemoData();
  const [filter, setFilter] = useState<MessFilter>("all");

  const rows = useMemo(() => heatmap(history, filter, settings), [history, filter, settings]);
  const stats = useMemo(() => summaryStats(history, settings), [history, settings]);
  const weekday = todayKey ? weekdayIndex(todayKey) : 0;
  const prediction = useMemo(
    () => predictWeekday(history, weekday, filter, settings),
    [history, weekday, filter, settings],
  );

  if (!now || !todayKey || !history.length || !board)
    return <div className="py-8 text-sm text-muted-foreground">Loading insights…</div>;

  const nowMinute = campusMinute(now);
  const recommendations = bestTimesToday(history, todayKey, nowMinute, settings);

  // Chart points at each slot midpoint, with a gap between meals.
  const chartData: { minute: number; predicted: number | null }[] = [];
  for (const meal of meals) {
    for (const p of prediction.filter((x) => x.slot.meal === meal.name))
      chartData.push({
        minute: (p.slot.start + p.slot.end) / 2,
        predicted: Math.round(p.percentage),
      });
    chartData.push({ minute: timeMinutes(meal.end) + 1, predicted: null });
  }
  const liveEntries = filter === "all" ? board : board.filter((m) => m.mess.id === filter);
  const anyOpen = liveEntries.some((m) => m.open);
  const livePercentage = anyOpen
    ? (liveEntries.reduce((a, m) => a + m.occupied, 0) /
        liveEntries.reduce((a, m) => a + m.mess.seats, 0)) *
      100
    : null;
  const { moderate, high, full } = settings.thresholds;
  const inRange = nowMinute >= 480 && nowMinute <= 1320;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Insights</h1>
          <p className="mt-3 text-sm text-muted-foreground">A better time for every mealtime.</p>
        </div>
        <ClockLabel />
      </div>

      <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Summary">
        <Stat
          icon={Utensils}
          label="Busiest meal of the week"
          value={stats.busiestMeal?.meal ?? "–"}
          hint={`~${Math.round(stats.busiestMeal?.diners ?? 0).toLocaleString("en-IN")} diners a day`}
        />
        <Stat
          icon={TrendingUp}
          label="Busiest mess"
          value={stats.busiestMess?.name ?? "–"}
          hint={`Peaks at ~${Math.round(stats.busiestMess?.peakPercentage ?? 0)}% full on average`}
        />
        <Stat
          icon={CalendarClock}
          label="Quietest time slot"
          value={
            stats.quietest
              ? `${stats.quietest.weekday.slice(0, 3)} ${stats.quietest.slot.label}`
              : "–"
          }
          hint={
            stats.quietest
              ? `${stats.quietest.slot.meal} · ~${Math.round(stats.quietest.percentage)}% full`
              : ""
          }
        />
        <Stat
          icon={Users}
          label="Average daily footfall"
          value={stats.averageDailyFootfall.toLocaleString("en-IN")}
          hint="Entries across all messes and meals"
        />
      </section>

      <section className="mt-10" aria-label="Best times to eat today">
        <h2 className="text-xl font-bold">Best times to eat today</h2>
        <p className="mt-2 text-xs text-muted-foreground">
          Based on the average {WEEKDAYS[weekday]} over the last 4 weeks.
        </p>
        {recommendations.length ? (
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {recommendations.map((rec) => (
              <article key={rec.meal} className="panel p-5">
                <h3 className="text-base font-bold">{rec.meal}</h3>
                <div className="mt-4 flex items-start gap-3">
                  <ThumbsUp size={18} className="mt-0.5 shrink-0 text-low" />
                  <div className="text-sm">
                    <p className="font-semibold">
                      {messName(rec.best.messId)} at {rec.best.slot.label}
                    </p>
                    <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                      ~{Math.round(rec.best.percentage)}% full <LevelBadge level={rec.best.level} />
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex items-start gap-3 border-t pt-4">
                  {rec.avoid.level === "Low" ? (
                    <p className="text-xs leading-5 text-muted-foreground">
                      Quiet throughout: no crowding expected at any mess.
                    </p>
                  ) : (
                    <>
                      <ThumbsDown size={18} className="mt-0.5 shrink-0 text-full" />
                      <div className="text-sm">
                        <p className="font-medium">
                          Avoid: {messName(rec.avoid.messId)} at {rec.avoid.slot.label}
                        </p>
                        <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                          ~{Math.round(rec.avoid.percentage)}% full{" "}
                          <LevelBadge level={rec.avoid.level} />
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="panel mt-4 p-6 text-sm text-muted-foreground">
            All of today’s meals are over. Tomorrow’s breakfast starts at {meals[0].start}.
          </div>
        )}
      </section>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Crowd patterns</h2>
        <div
          className="flex flex-wrap gap-1 rounded-lg bg-muted p-1"
          role="group"
          aria-label="Mess"
        >
          {FILTERS.map((f) => (
            <Button
              key={f.id}
              size="sm"
              variant={filter === f.id ? "default" : "ghost"}
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </Button>
          ))}
        </div>
      </div>

      <section className="panel mt-4 p-5 sm:p-6" aria-label="Today's predicted crowd">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold">Today’s predicted crowd</h3>
          <span className="text-[11px] text-muted-foreground">
            % of seats occupied · {FILTERS.find((f) => f.id === filter)?.label}
          </span>
        </div>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
              <ReferenceArea y1={0} y2={moderate} fill="var(--low)" fillOpacity={0.06} />
              <ReferenceArea y1={moderate} y2={high} fill="var(--moderate)" fillOpacity={0.07} />
              <ReferenceArea y1={high} y2={full} fill="var(--high)" fillOpacity={0.08} />
              <ReferenceArea y1={full} y2={100} fill="var(--full)" fillOpacity={0.1} />
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                dataKey="minute"
                type="number"
                domain={[480, 1320]}
                ticks={meals.map((m) => timeMinutes(m.start))}
                tickFormatter={formatMinute}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, moderate, high, 100]}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `${v}%`}
              />
              <Tooltip
                formatter={(value: number) => [`${value}% full`, "Predicted"]}
                labelFormatter={(minute: number) => formatMinute(Math.floor(minute))}
                contentStyle={{ borderRadius: 10, border: "1px solid var(--border)", fontSize: 12 }}
              />
              {inRange && (
                <ReferenceLine
                  x={nowMinute}
                  stroke="var(--saffron)"
                  strokeDasharray="4 4"
                  label={{ value: "Now", position: "top", fontSize: 11, fill: "var(--foreground)" }}
                />
              )}
              <Line
                type="monotone"
                dataKey="predicted"
                stroke="var(--primary)"
                strokeWidth={2.5}
                dot={false}
                connectNulls={false}
                isAnimationActive={false}
              />
              {livePercentage !== null && inRange && (
                <ReferenceDot
                  x={nowMinute}
                  y={Math.min(100, Math.round(livePercentage))}
                  r={6}
                  fill="var(--saffron)"
                  stroke="var(--card)"
                  strokeWidth={2}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-5 rounded bg-primary" /> Predicted (4-week average)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-saffron" />
            {livePercentage !== null
              ? `Live now: ~${Math.round(livePercentage)}% full`
              : "Live value shows during meal hours"}
          </span>
          <span>Bands: Low · Moderate · High · Full</span>
        </p>
      </section>

      <section className="panel mt-6 p-5 sm:p-6" aria-label="Peak hours heatmap">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold">Peak hours heatmap</h3>
          <span className="text-[11px] text-muted-foreground">
            Average % full · 15-minute slots
          </span>
        </div>
        <div className="mt-5">
          <Heatmap rows={rows} today={weekday} />
        </div>
      </section>

      <p className="mt-6 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
        <Info size={15} className="mt-0.5 shrink-0 text-primary" />
        Predictions are based on simulated history. With real scanner logs, the same method (same
        weekday and time-slot averages) gives real forecasts.
      </p>
    </>
  );
}
