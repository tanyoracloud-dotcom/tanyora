import { site } from "./site";

export const REFERRAL_COMMISSION_PERCENT = 10;
export const REFERRAL_SIGNUP_BONUS = 0;
export function validReferralCode(code: string | undefined): string | undefined {
  return code && /^[A-Za-z0-9]{2,20}$/.test(code) ? code : undefined;
}
export function referralLink(code: string | undefined): string {
  const valid = validReferralCode(code);
  return valid ? `${site.publicUrl}/r/${valid}` : "";
}