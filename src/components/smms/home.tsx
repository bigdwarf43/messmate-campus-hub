import { Clock, ArrowUpRight, Utensils, Leaf, CalendarDays } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useSession } from "./session";
import { getMealStatus, meals } from "@/lib/smms-config";
import food from "@/assets/kerala-thali.asset.json";
import { MenuPreview } from "./menu";
import { useSimulation } from "./simulation-context";
import { CrowdBoard } from "./crowd-board";
export function HomePage() {
  const { session } = useSession();
  const { now } = useSimulation();
  const status = now ? getMealStatus(now) : null;
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-medium text-muted-foreground">
            YOUR DAILY DINING COMPANION
          </p>
          <h1 className="text-3xl font-bold">
            Hi, {session?.email.split("@")[0] ?? "student"} <span className="text-saffron">☀</span>
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">A good day starts with a good meal.</p>
        </div>
        <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
          <CalendarDays size={15} />
          {now?.toLocaleDateString("en-IN", {
            timeZone: "Asia/Kolkata",
            weekday: "short",
            day: "numeric",
            month: "long",
          }) ?? "IIM Kozhikode"}
          <span className="rounded-md border px-2 py-1 text-[10px]">IST</span>
        </div>
      </div>
      <section className="meal-banner mt-8 flex flex-wrap items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-card text-primary">
            <Utensils size={24} />
          </span>
          <div>
            <p className="text-[10px] font-semibold text-primary">
              {status?.serving ? "NOW SERVING" : "UP NEXT"}
            </p>
            <h2 className="mt-1 text-xl font-bold text-primary">
              {status?.meal.name ?? "Daily campus meals"}
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock size={12} />
              {status
                ? `${status.tomorrow ? "Tomorrow · " : ""}${status.meal.start} – ${status.meal.end}`
                : "All timings in India Standard Time"}
            </p>
          </div>
        </div>
        <Button variant="outline" asChild>
          <Link to="/menu">
            View menu
            <ArrowUpRight />
          </Link>
        </Button>
      </section>
      <CrowdBoard />
      <MenuPreview now={now} />
      <div className="mt-8 grid gap-7 lg:grid-cols-[1.2fr_1fr]">
        <section>
          <h2 className="mb-4 text-lg font-bold">A fresh plate, every day</h2>
          <img
            className="campus-photo"
            src={food.url}
            alt="Kerala vegetarian thali with rice and fresh vegetables"
          />
          <div className="mt-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold">Made for your mealtime</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Four meals. Three messes. One campus.
              </p>
            </div>
            <Button variant="ghost" size="icon" asChild>
              <Link to="/menu" aria-label="Open menu">
                <ArrowUpRight />
              </Link>
            </Button>
          </div>
        </section>
        <section>
          <h2 className="mb-4 text-lg font-bold">The daily rhythm</h2>
          <div className="panel px-6 py-2">
            {meals.map((meal, i) => (
              <div
                className={`flex items-center justify-between gap-3 py-4 ${i !== 3 ? "border-b" : ""}`}
                key={meal.name}
              >
                <span className="flex items-center gap-3 text-xs font-medium">
                  <Clock size={15} className="text-muted-foreground" />
                  {meal.name}
                </span>
                <span className="text-xs text-muted-foreground">
                  {meal.start} – {meal.end}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="mt-8 flex items-center gap-2.5 text-xs text-muted-foreground">
        <Leaf size={16} className="text-primary" />
        Every mindful plate makes a difference.
      </div>
    </>
  );
}
