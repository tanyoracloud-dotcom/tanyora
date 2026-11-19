import { describe, expect, it } from "vitest";
import { referralLink, referralSignupUrl, validReferralCode, REFERRAL_COMMISSION_PERCENT, REFERRAL_SIGNUP_BONUS } from "./referrals";

describe("referral rules", () => {
  it("has no signup bonus", () => expect(REFERRAL_SIGNUP_BONUS).toBe(0));
  it("keeps ten percent commission", () => expect(REFERRAL_COMMISSION_PERCENT).toBe(10));
  it("uses the owner domain and a letter code", () => expect(referralLink("hfgtrf")).toBe("https://tanyora.com/r/hfgtrf"));
  it("preserves numeric links", () => expect(referralLink("10005")).toBe("https://tanyora.com/r/10005"));
  it("preserves legacy codes", () => expect(validReferralCode("abc12345")).toBe("abc12345"));
  it("rejects redirects and path injection", () => expect(referralLink("https://evil.test")).toBe(""));
  it("opens both owner-domain invitations on signup preserving the old code", () => {
    for (const host of ["tanyora.com", "www.tanyora.com", "app.tanyora.com"]) {
      expect(referralSignupUrl(`https://${host}/r/aaaaar`, "aaaaar")).toBe("https://app.tanyora.com/auth?mode=signup&ref=aaaaar");
    }
  });
  it("preserves random and numeric invitation attribution", () => {
    for (const code of ["hfgtrf", "10005"]) {
      expect(referralSignupUrl(`https://tanyora.com/r/${code}`, code)).toBe(`https://app.tanyora.com/auth?mode=signup&ref=${code}`);
    }
  });
  it("keeps preview invitations on their own origin", () => {
    expect(referralSignupUrl("http://localhost:8080/r/hfgtrf", "hfgtrf")).toBe("http://localhost:8080/auth?mode=signup&ref=hfgtrf");
  });
});