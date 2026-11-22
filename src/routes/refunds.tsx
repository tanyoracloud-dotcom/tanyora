import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalDoc } from "@/components/LegalDoc";
import { pageHead } from "@/lib/site";

export const Route = createFileRoute("/refunds")({
  head: () => pageHead("Refunds, Cancellation and Billing", "Billing, cancellation and refund terms for Tanyora plans, and how creator payouts work.", "/refunds"),
  component: Refunds,
});

function Refunds() {
  return (
    <LegalDoc
      title="Refunds, Cancellation and Billing"
      intro={<p>Tanyora accounts are currently free. New subscription purchases are currently unavailable. This page covers earlier purchases and creator payouts.</p>}
      sections={[
        { id: "prices", title: "Prices and renewal", body: <p>No new subscription payments are accepted. Earlier website plans used a fixed 30-day period without automatic renewal.</p> },
        { id: "play", title: "Purchases in the Android app", body: <p>Subscription purchases are not offered in the Android app.</p> },
        { id: "web", title: "Purchases on the website", body: <ul><li>You can cancel anytime; you keep access until the end of the paid period.</li><li>If you were charged by mistake, charged twice, or the service did not work as described, request a refund within 7 days through the <Link to="/contact">contact form</Link>. Approved refunds are returned to the original payment method within 5–10 business days.</li><li>No refunds are given for accounts suspended for breaking our <Link to="/terms">Terms</Link>.</li></ul> },
        { id: "rewards", title: "Creator rewards are not purchases", body: <p>Rewards and payouts are not payments for a purchase and are not refundable. They are governed by the <Link to="/website-financial-policy">Website Creator &amp; Financial Policy</Link>. Rewards from invalid or fraudulent activity are withheld or reversed.</p> },
        { id: "help", title: "Billing help", body: <p>Use the <Link to="/contact">contact form</Link> with topic "Earnings & payouts" or escalate to the <Link to="/grievance">Grievance Officer</Link>.</p> },
      ]}
    />
  );
}
