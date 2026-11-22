import { describe, it, expect } from "vitest";
import { hostRedirect, WEB_ONLY_PATHS } from "./app-mode";
const M = "https://tanyora.com", W = "https://app.tanyora.com";
describe("installed app subscriptions", () => {
  it("keeps website financial policies outside the installed app", () => {
    expect(WEB_ONLY_PATHS.includes("/website-financial-policy")).toBe(true);
    expect(WEB_ONLY_PATHS.includes("/refunds")).toBe(true);
  });
  it("keeps bot information outside the installed app", () => {
    expect(WEB_ONLY_PATHS.includes("/bot-info")).toBe(true);
  });
  it("keeps referrals outside the installed app", () => {
    expect(WEB_ONLY_PATHS.includes("/referrals")).toBe(true);
  });
  it("keeps earnings outside the installed app", () => {
    expect(WEB_ONLY_PATHS.includes("/earnings")).toBe(true);
  });
  it("allows Go Ad Free to open the subscription page", () => {
    expect(WEB_ONLY_PATHS.includes("/plans")).toBe(false);
  });
});
describe("hostRedirect", () => {
  it("keeps account paths on an isolated preview host", () => {
    for (const path of ["/auth", "/dashboard", "/referrals", "/plans"]) {
      expect(hostRedirect("localhost:8080", path, M, W)).toBeNull();
      expect(hostRedirect("preview.example", path, M, W)).toBeNull();
    }
  });
  it("keeps landing on main domain", () => expect(hostRedirect("tanyora.com", "/", M, W)).toBeNull());
  it("keeps share links on main domain", () => expect(hostRedirect("tanyora.com", "/s/abc", M, W)).toBeNull());
  it("sends login on main to subdomain", () => expect(hostRedirect("tanyora.com", "/auth", M, W)).toBe("https://app.tanyora.com/auth"));
  it("sends share links on subdomain to main", () => expect(hostRedirect("app.tanyora.com", "/s/abc", M, W)).toBe("https://tanyora.com/s/abc"));
  it("does nothing when both hosts are same", () => expect(hostRedirect("x.lovable.app", "/auth", "https://x.lovable.app", "https://x.lovable.app")).toBeNull());
});
