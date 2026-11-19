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

/** Resolve invitations before rendering, including browsers without JavaScript. */
export function referralSignupUrl(requestUrl: string, code: string): string {
  const request = new URL(requestUrl);
  const ownerHosts = [new URL(site.publicUrl).hostname, new URL(site.webUrl).hostname, `www.${new URL(site.publicUrl).hostname}`];
  const destination = new URL("/auth", ownerHosts.includes(request.hostname) ? site.webUrl : request.origin);
  destination.searchParams.set("mode", "signup");
  const ref = validReferralCode(code);
  if (ref) destination.searchParams.set("ref", ref);
  return destination.toString();
}