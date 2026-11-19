import { describe, expect, it } from "vitest";
import { referralLink, validReferralCode, REFERRAL_COMMISSION_PERCENT, REFERRAL_SIGNUP_BONUS } from "./referrals";

describe("referral rules", () => {
  it("has no signup bonus", () => expect(REFERRAL_SIGNUP_BONUS).toBe(0));
  it("keeps ten percent commission", () => expect(REFERRAL_COMMISSION_PERCENT).toBe(10));
  it("uses the owner domain and a letter code", () => expect(referralLink("hfgtrf")).toBe("https://tanyora.com/r/hfgtrf"));
  it("preserves numeric links", () => expect(referralLink("10005")).toBe("https://tanyora.com/r/10005"));
  it("preserves legacy codes", () => expect(validReferralCode("abc12345")).toBe("abc12345"));
  it("rejects redirects and path injection", () => expect(referralLink("https://evil.test")).toBe(""));
});