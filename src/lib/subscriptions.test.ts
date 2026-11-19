import { expect, it } from "vitest";
import { assertSubscriptionPurchaseAllowed } from "./subscriptions";

it.each(["plus", "pro"])("blocks new %s subscriptions", plan => {
  expect(() => assertSubscriptionPurchaseAllowed(plan)).toThrow("Subscription purchases are currently unavailable.");
});
it("preserves wallet operations", () => {
  expect(() => assertSubscriptionPurchaseAllowed()).not.toThrow();
});