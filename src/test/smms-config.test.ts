import { describe, expect, it } from "vitest";
import {
  EMAIL_DOMAIN,
  DEMO_CODE,
  isInstitutionalEmail,
  isDemoCode,
  meals,
  messes,
  getMealStatus,
} from "@/lib/smms-config";
describe("SMMS campus rules", () => {
  it("accepts only the configured institutional email domain", () => {
    expect(EMAIL_DOMAIN).toBe("@iimk.ac.in");
    expect(isInstitutionalEmail("aparna@iimk.ac.in")).toBe(true);
    expect(isInstitutionalEmail(" APARNA@IIMK.AC.IN ")).toBe(true);
    for (const email of [
      "aparna@gmail.com",
      "aparna@iimk.ac.in.evil.com",
      "@iimk.ac.in",
      "a b@iimk.ac.in",
      "a@b@iimk.ac.in",
    ])
      expect(isInstitutionalEmail(email)).toBe(false);
  });
  it("accepts the demo one-time code 482913 and rejects others", () => {
    expect(DEMO_CODE).toBe("482913");
    expect(isDemoCode("482913")).toBe(true);
    expect(isDemoCode("123456")).toBe(false);
  });
  it("configures Phase 5 Mess with 350 seats", () => {
    expect(messes.find((m) => m.name === "Phase 5 Mess")?.seats).toBe(350);
  });
  it("configures J Mess with 250 seats", () => {
    expect(messes.find((m) => m.name === "J Mess")?.seats).toBe(250);
  });
  it("configures H Mess with 200 seats", () => {
    expect(messes.find((m) => m.name === "H Mess")?.seats).toBe(200);
  });
  it.each([
    ["Breakfast", "07:30", "09:30"],
    ["Lunch", "12:30", "14:30"],
    ["Evening Snacks", "16:30", "17:30"],
    ["Dinner", "19:30", "21:30"],
  ])("configures %s at %s–%s", (name, start, end) => {
    expect(meals.find((m) => m.name === name)).toEqual({ name, start, end });
  });
  it("shows a currently served meal using campus time", () => {
    expect(getMealStatus(new Date("2026-12-04T07:30:00Z"))).toMatchObject({
      meal: { name: "Lunch" },
      serving: true,
      tomorrow: false,
    });
  });
  it("shows the next meal at the end of a serving window", () => {
    expect(getMealStatus(new Date("2026-12-04T09:00:00Z"))).toMatchObject({
      meal: { name: "Evening Snacks" },
      serving: false,
    });
  });
  it("shows tomorrow breakfast after dinner ends", () => {
    expect(getMealStatus(new Date("2026-12-04T16:00:00Z"))).toMatchObject({
      meal: { name: "Breakfast" },
      serving: false,
      tomorrow: true,
    });
  });
});
