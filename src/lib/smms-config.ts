export const EMAIL_DOMAIN = "@iimk.ac.in";
export const DEMO_CODE = "482913";
export const SESSION_KEY = "smms.session";
export type Role = "Student" | "Mess Staff";
export const messes = [
  {
    id: "phase-5",
    name: "Phase 5 Mess",
    seats: 350,
    location: "Phase 5 · Main dining hall",
    short: "P5",
  },
  { id: "j", name: "J Mess", seats: 250, location: "J Block · Campus dining", short: "J" },
  { id: "h", name: "H Mess", seats: 200, location: "H Block · Campus dining", short: "H" },
] as const;
export const meals = [
  { name: "Breakfast", start: "07:30", end: "09:30" },
  { name: "Lunch", start: "12:30", end: "14:30" },
  { name: "Evening Snacks", start: "16:30", end: "17:30" },
  { name: "Dinner", start: "19:30", end: "21:30" },
] as const;
export function isInstitutionalEmail(value: string) {
  const email = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+$/.test(email) && email.endsWith(EMAIL_DOMAIN);
}
export function isDemoCode(value: string) {
  return value === DEMO_CODE;
}
const minutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};
export function getMealStatus(now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const current =
    Number(parts.find((p) => p.type === "hour")?.value ?? 0) * 60 +
    Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  const serving = meals.find(
    (meal) => current >= minutes(meal.start) && current < minutes(meal.end),
  );
  if (serving) return { meal: serving, serving: true, tomorrow: false };
  const next = meals.find((meal) => current < minutes(meal.start));
  return { meal: next ?? meals[0], serving: false, tomorrow: !next };
}
export function pageHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} · SMMS | IIM Kozhikode` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} · SMMS` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
