import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Lock,
  MessageSquare,
  Minus,
  Star,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { MealName } from "@/data/menu-types";
import { meals, messes } from "@/lib/smms-config";
import { getMenuItems } from "@/lib/menu";
import { campusMinute, type MessId } from "@/lib/simulation";
import {
  COMMENT_LIMIT,
  DIMENSIONS,
  DIMENSION_LABELS,
  averageOverallBy,
  checkSubmission,
  dayName,
  dishScores,
  findOwnFeedback,
  recentComments,
  relativeTime,
  startedMeals,
  weekComparison,
  type Dimension,
  type FeedbackEntry,
  type Ratings,
} from "@/lib/feedback";
import { useSession } from "./session";
import { useSimulation } from "./simulation-context";
import { useDemoData } from "./demo-data-context";
import { useMenuData } from "./menu-context";
import { ClockLabel } from "./demo-controls";

function Stars({
  value,
  onChange,
  label,
  size = 22,
}: {
  value: number;
  onChange?: (value: number) => void;
  label: string;
  size?: number;
}) {
  if (!onChange)
    return (
      <span className="inline-flex gap-0.5" role="img" aria-label={`${label}: ${value} out of 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            size={size}
            className={n <= value ? "fill-saffron text-saffron" : "text-border"}
          />
        ))}
      </span>
    );
  return (
    <span className="inline-flex gap-1" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          className="star-button"
          onClick={() => onChange(n)}
        >
          <Star size={size} className={n <= value ? "fill-saffron text-saffron" : "text-border"} />
        </button>
      ))}
    </span>
  );
}

function Change({ value }: { value: number }) {
  const Icon = value > 0.04 ? ArrowUpRight : value < -0.04 ? ArrowDownRight : Minus;
  const color = value > 0.04 ? "text-low" : value < -0.04 ? "text-full" : "text-muted-foreground";
  return (
    <span className={`flex items-center gap-0.5 text-[11px] font-medium ${color}`}>
      <Icon size={13} />
      {value > 0 ? "+" : ""}
      {value.toFixed(2)} vs last week
    </span>
  );
}

const emptyRatings: Partial<Ratings> = {};

/** The meal being served now, or the most recent one that has started today. */
function defaultFeedbackMeal(available: readonly MealName[]): MealName | null {
  return available.at(-1) ?? null;
}

function FeedbackForm() {
  const { session } = useSession();
  const { now } = useSimulation();
  const { feedback, addFeedback, todayKey } = useDemoData();
  const { data: menu } = useMenuData();
  const nowMinute = now ? campusMinute(now) : 0;
  const available = startedMeals(nowMinute);
  const defaultMeal = defaultFeedbackMeal(available);
  const [meal, setMeal] = useState<MealName | null>(defaultMeal);
  const [messId, setMessId] = useState<MessId>("phase-5");
  const [ratings, setRatings] = useState<Partial<Ratings>>(emptyRatings);
  const [loved, setLoved] = useState<string[]>([]);
  const [disliked, setDisliked] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [justSubmitted, setJustSubmitted] = useState(false);

  // Follow the clock: when a new meal starts, move the form to it.
  useEffect(() => {
    setMeal(defaultMeal);
  }, [defaultMeal, todayKey]);
  useEffect(() => {
    setLoved([]);
    setDisliked([]);
    setError("");
  }, [meal]);

  if (!session || !todayKey) return null;
  if (!meal)
    return (
      <div className="panel flex items-start gap-3 p-6 text-sm">
        <Lock size={18} className="mt-0.5 shrink-0 text-muted-foreground" />
        <div>
          <p className="font-semibold">Feedback opens when breakfast starts</p>
          <p className="mt-1 text-xs text-muted-foreground">
            You can rate a meal once it has started. Breakfast begins at {meals[0].start}.
          </p>
        </div>
      </div>
    );

  const own = findOwnFeedback(feedback, session.email, todayKey, meal);
  const items = getMenuItems(dayName(todayKey), meal, menu);

  const toggle = (id: string, kind: "loved" | "disliked") => {
    if (kind === "loved") {
      setLoved((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
      setDisliked((d) => d.filter((x) => x !== id));
    } else {
      setDisliked((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));
      setLoved((l) => l.filter((x) => x !== id));
    }
  };

  const submit = () => {
    if (!now) return;
    const check = checkSubmission(
      feedback,
      session.email,
      todayKey,
      meal,
      nowMinute,
      ratings,
      comment.trim(),
    );
    if (!check.ok) return setError(check.reason);
    const entry: FeedbackEntry = {
      id: `own-${now.getTime()}`,
      email: session.email,
      author: session.email.split("@")[0] ?? "Anonymous",
      date: todayKey,
      meal,
      messId,
      ratings: ratings as Ratings,
      loved,
      disliked,
      comment: comment.trim(),
      createdAt: now.getTime(),
    };
    addFeedback(entry);
    setRatings(emptyRatings);
    setComment("");
    setError("");
    setJustSubmitted(true);
    toast.success("Thanks for your feedback!", {
      description: `${meal} · ${messes.find((m) => m.id === messId)?.name}`,
    });
  };

  return (
    <section className="panel p-5 sm:p-6" aria-label="Rate your meal">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Rate your meal</h2>
        <span className="text-[11px] text-muted-foreground">Today · one rating per meal</span>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-2 text-xs font-medium text-muted-foreground">Meal</p>
          <div
            className="flex flex-wrap gap-1 rounded-lg bg-muted p-1"
            role="group"
            aria-label="Meal"
          >
            {meals.map((m) => {
              const open = available.includes(m.name);
              return (
                <Button
                  key={m.name}
                  size="sm"
                  variant={meal === m.name ? "default" : "ghost"}
                  disabled={!open}
                  aria-pressed={meal === m.name}
                  title={open ? undefined : `Opens at ${m.start}`}
                  onClick={() => {
                    setMeal(m.name);
                    setJustSubmitted(false);
                  }}
                >
                  {m.name === "Evening Snacks" ? "Snacks" : m.name}
                </Button>
              );
            })}
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-medium text-muted-foreground">I ate at</p>
          <div
            className="flex flex-wrap gap-1 rounded-lg bg-muted p-1"
            role="group"
            aria-label="Mess"
          >
            {messes.map((m) => (
              <Button
                key={m.id}
                size="sm"
                variant={messId === m.id ? "default" : "ghost"}
                aria-pressed={messId === m.id}
                disabled={Boolean(own)}
                onClick={() => setMessId(m.id)}
              >
                {m.name}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {own ? (
        <div className="mt-6 rounded-xl bg-secondary p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-primary">
            <CheckCircle2 size={18} className={justSubmitted ? "reader-pop" : ""} />
            {justSubmitted ? "Thanks! Your feedback is saved." : "You've already rated this meal"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {own.meal} at {messes.find((m) => m.id === own.messId)?.name}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {DIMENSIONS.map((d) => (
              <div key={d} className="flex items-center justify-between gap-3 text-sm">
                <span>{DIMENSION_LABELS[d]}</span>
                <Stars value={own.ratings[d]} label={DIMENSION_LABELS[d]} size={16} />
              </div>
            ))}
          </div>
          {own.comment && (
            <p className="mt-4 text-sm italic text-muted-foreground">“{own.comment}”</p>
          )}
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {DIMENSIONS.map((d: Dimension) => (
              <div key={d} className="flex flex-wrap items-center justify-between gap-2">
                <span className={`text-sm ${d === "overall" ? "font-semibold" : ""}`}>
                  {DIMENSION_LABELS[d]}
                </span>
                <Stars
                  value={ratings[d] ?? 0}
                  label={`${DIMENSION_LABELS[d]} rating`}
                  onChange={(value) => setRatings({ ...ratings, [d]: value })}
                />
              </div>
            ))}
          </div>

          <div className="mt-6">
            <p className="text-xs font-medium text-muted-foreground">
              Dishes (optional): tap 👍 if you loved it, 👎 if you didn’t
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {items.map((item) => (
                <span
                  key={item.id}
                  className={`dish-chip ${loved.includes(item.id) ? "loved" : ""} ${disliked.includes(item.id) ? "disliked" : ""}`}
                >
                  <span className="px-1 text-xs">{item.name}</span>
                  <button
                    type="button"
                    aria-label={`Loved ${item.name}`}
                    aria-pressed={loved.includes(item.id)}
                    onClick={() => toggle(item.id, "loved")}
                  >
                    <ThumbsUp size={13} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Didn't like ${item.name}`}
                    aria-pressed={disliked.includes(item.id)}
                    onClick={() => toggle(item.id, "disliked")}
                  >
                    <ThumbsDown size={13} />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="mt-6">
            <label htmlFor="feedback-comment" className="text-xs font-medium text-muted-foreground">
              Comment (optional)
            </label>
            <Textarea
              id="feedback-comment"
              className="mt-2"
              rows={3}
              maxLength={COMMENT_LIMIT}
              placeholder="What did you like? What could be better?"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <p className="mt-1 text-right text-[11px] text-muted-foreground">
              {comment.length}/{COMMENT_LIMIT}
            </p>
          </div>
          {error && (
            <p className="mt-2 text-xs font-medium text-destructive" role="alert">
              {error}
            </p>
          )}
          <Button className="mt-3" onClick={submit}>
            Submit feedback
          </Button>
        </>
      )}
    </section>
  );
}

export function FeedbackPage() {
  const { now } = useSimulation();
  const { feedback, todayKey } = useDemoData();
  const { data: menu } = useMenuData();
  const comparison = useMemo(
    () => (todayKey ? weekComparison(feedback, todayKey) : []),
    [feedback, todayKey],
  );
  const byMeal = useMemo(() => averageOverallBy(feedback, "meal"), [feedback]);
  const byMess = useMemo(() => averageOverallBy(feedback, "messId"), [feedback]);
  const dishes = useMemo(() => dishScores(feedback, menu), [feedback, menu]);

  if (!now || !todayKey)
    return <div className="py-8 text-sm text-muted-foreground">Loading feedback…</div>;
  const comments = recentComments(feedback, now.getTime());

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Feedback</h1>
          <p className="mt-3 text-sm text-muted-foreground">Your plate. Your perspective.</p>
        </div>
        <ClockLabel />
      </div>

      <div className="mt-8">
        <FeedbackForm />
      </div>

      <h2 className="mt-10 text-xl font-bold">What students are saying</h2>
      <p className="mt-2 text-xs text-muted-foreground">
        Last 14 days · {feedback.length} ratings · averages out of 5
      </p>
      <section
        className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5"
        aria-label="Average ratings this week"
      >
        {comparison.map((c) => (
          <div key={c.dimension} className="panel p-4">
            <p className="text-xs text-muted-foreground">{c.label}</p>
            <p className="mt-2 flex items-baseline gap-1 font-display text-2xl font-bold text-primary">
              {c.current.toFixed(1)}
              <Star size={16} className="fill-saffron text-saffron" />
            </p>
            <div className="mt-1">
              <Change value={c.change} />
            </div>
          </div>
        ))}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {[
          { title: "Average overall rating by meal", data: byMeal },
          { title: "Average overall rating by mess", data: byMess },
        ].map((chart) => (
          <section key={chart.title} className="panel p-5" aria-label={chart.title}>
            <h3 className="text-sm font-bold">{chart.title}</h3>
            <div className="mt-4 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart.data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="label"
                    tickFormatter={(v: string) => v.replace("Evening ", "").replace(" Mess", "")}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 5]}
                    ticks={[0, 1, 2, 3, 4, 5]}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--muted)" }}
                    formatter={(value: number) => [`${value.toFixed(2)} / 5`, "Average"]}
                    contentStyle={{
                      borderRadius: 10,
                      border: "1px solid var(--border)",
                      fontSize: 12,
                    }}
                  />
                  <Bar
                    dataKey="average"
                    fill="var(--primary)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={46}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {[
          {
            title: "Top rated dishes",
            list: dishes.top,
            icon: ThumbsUp,
            color: "text-low",
            empty: "No standout favourites yet.",
          },
          {
            title: "Least liked dishes",
            list: dishes.least,
            icon: ThumbsDown,
            color: "text-full",
            empty: "No dishes with mostly negative votes.",
          },
        ].map((block) => (
          <section key={block.title} className="panel p-5" aria-label={block.title}>
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <block.icon size={16} className={block.color} />
              {block.title}
            </h3>
            {block.list.length ? (
              <ol className="mt-3 divide-y">
                {block.list.map((dish, i) => (
                  <li
                    key={dish.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <span className="flex items-center gap-3">
                      <span className="w-4 text-xs text-muted-foreground">{i + 1}</span>
                      {dish.name}
                    </span>
                    <span className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <ThumbsUp size={12} />
                        {dish.loved}
                      </span>
                      <span className="flex items-center gap-1">
                        <ThumbsDown size={12} />
                        {dish.disliked}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">{block.empty}</p>
            )}
          </section>
        ))}
      </div>

      <section className="mt-6" aria-label="Recent comments">
        <h3 className="flex items-center gap-2 text-base font-bold">
          <MessageSquare size={17} className="text-primary" />
          Recent comments
        </h3>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {comments.map((entry) => (
            <article key={entry.id} className="panel p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Stars value={entry.ratings.overall} label="Overall" size={14} />
                <span className="text-[11px] text-muted-foreground">
                  {relativeTime(entry.createdAt, now.getTime())}
                </span>
              </div>
              <p className="mt-2 text-sm leading-6">{entry.comment}</p>
              <p className="mt-2 text-[11px] text-muted-foreground">
                <span className="font-medium capitalize text-foreground">{entry.author}</span> ·{" "}
                {entry.meal} · {messes.find((m) => m.id === entry.messId)?.name}
              </p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
