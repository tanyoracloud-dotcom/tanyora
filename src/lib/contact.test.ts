import { describe, expect, it } from "vitest";
import { contactTopics } from "./contact";

describe("app support topics", () => {
  it("excludes payout enquiries from app support", () => {
    expect(contactTopics(false).map((topic) => topic.value)).toEqual(["general", "account", "technical", "privacy", "business"]);
  });
  it("preserves payout enquiries for website account support", () => {
    expect(contactTopics().some((topic) => topic.value === "payout")).toBe(true);
  });
});