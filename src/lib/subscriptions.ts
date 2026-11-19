/** New subscriptions are paused; historical orders still reconcile normally. */
export function assertSubscriptionPurchaseAllowed(plan?: string): void {
  if (plan) throw new Error("Subscription purchases are currently unavailable.");
}