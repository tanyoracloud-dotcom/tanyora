import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { pageHead } from "@/lib/site";
import { Button } from "@/components/ui/button";
import { syncZapupiDeposit } from "@/lib/zapupi.functions";

export const Route = createFileRoute("/_authenticated/plans")({
  head: () => pageHead("Cloud sharing", "Manage your Tanyora files. Subscription purchases are currently unavailable.", undefined, true),
  validateSearch: (s: Record<string, unknown>): { status?: string | undefined; order_id?: string | undefined } => ({
    status: typeof s["status"] === "string" ? (s["status"] as string) : undefined,
    order_id: typeof s["order_id"] === "string" ? (s["order_id"] as string) : undefined,
  }),
  component: Plans,
});


function Plans() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { order_id } = Route.useSearch();
  const syncDeposit = useServerFn(syncZapupiDeposit);
  const synced = useRef<string | null>(null);

  useEffect(() => {
    if (!order_id || synced.current === order_id) return;
    synced.current = order_id;
    (async () => {
      try {
        const { result } = await syncDeposit({ data: { order_id } });
        if (result === "credited" || result === "already") toast.success("Payment successful — your plan is now active.");
        else if (result === "failed") toast.error("Payment failed or was cancelled.");
        else if (result === "mismatch") toast.error("Paid amount did not match. Support will review it.");
        else toast.info("Payment is being confirmed. Your plan will activate shortly.");
      } catch {
        toast.error("Could not verify the payment yet. It will update automatically.");
      }
      qc.invalidateQueries({ queryKey: ["profile"] });
      navigate({ to: "/plans", search: { status: undefined, order_id: undefined }, replace: true });
    })();
  }, [order_id, syncDeposit, qc, navigate]);

  return <div className="max-w-2xl space-y-4">
    <h1 className="text-2xl font-bold">Cloud sharing</h1>
    <p className="text-muted-foreground">Subscription purchases are currently unavailable. Continue uploading and sharing your files.</p>
    <Button asChild><Link to="/content">My files</Link></Button>
  </div>;
}
