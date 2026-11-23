import { describe, expect, it } from "vitest";
import { countedViews, fileMetadata, formatFileDate, viewEarnings } from "./format";

const file = { size: 348569, created_at: "2026-10-13T10:00:00Z", views: 42 };

describe("view earnings chart rate", () => {
  it("pays $4 per 1,000 counted views for both daily points and totals", () => {
    const days = [1000, 500, 250];
    const earnings = days.map(viewEarnings);
    expect(earnings).toEqual([4, 2, 1]);
    expect(viewEarnings(days.reduce((sum, views) => sum + views, 0))).toBe(7);
    expect(earnings.reduce((sum, amount) => sum + amount, 0)).toBe(7);
    expect(viewEarnings(0)).toBe(0);
  });
});

describe("file metadata", () => {
  it("excludes view counts in the installed app", () => {
    expect(fileMetadata(file, true)).toBe("340.4 KB · 13 Oct 2026");
  });
  it("keeps view counts available on the website", () => {
    expect(fileMetadata(file, false)).toBe("340.4 KB · 13 Oct 2026 · 42 views");
  });
  it("uses upload dates instead of negative relative times", () => {
    expect(formatFileDate("2026-10-14T10:00:00Z")).toBe("14 Oct 2026");
  });
});

describe("counted views percentage", () => {
  it("shows the admin-set share of recorded views", () => {
    expect(countedViews(100, 95)).toBe(95);
    expect(countedViews(100, 94)).toBe(94);
  });
  it("leaves views untouched at 100 percent", () => {
    expect(countedViews(100, 100)).toBe(100);
    expect(countedViews(42)).toBe(42);
  });
  it("never rounds a partial view up", () => {
    expect(countedViews(7, 95)).toBe(6);
    expect(countedViews(1, 95)).toBe(0);
  });
  it("applies the same share to every day of a weekly chart", () => {
    const recorded = [9, 9, 9, 9, 9, 9, 9];
    expect(recorded.reduce((s, v) => s + countedViews(v, 95), 0)).toBe(56);
  });
});
