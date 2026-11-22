import { pageHead } from "@/lib/site";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Wallet, Clock, CheckCircle2, Users, Check, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/StatusBadge";
import { useProfile } from "./route";
import { EarningShareNotice } from "@/components/EarningPercent";
import { money } from "@/lib/format";
import { PAYOUT_METHODS, payoutMethod, type PayoutValue } from "@/lib/payouts";

export const Route = createFileRoute("/_authenticated/earnings")({
  head: () => pageHead("Earnings", "Your plan and payout history.", undefined, true),
  component: Earnings,
});

const plans = [
  { id: "view" as const, name: "View earnings", desc: "4.00 USD per 1,000 eligible views on your shared files." },
  { id: "referral" as const, name: "Referral commission", desc: "10% of your referred creators' eligible view earnings. No signup bonus." },
];

function Earnings() {
  const { data: p } = useProfile();
  const qc = useQueryClient();
  const [changing, setChanging] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PayoutValue>("upi");
  const [details, setDetails] = useState("");
  const { data: wd } = useQuery({
    queryKey: ["my-withdrawals"],
    queryFn: async () => (await supabase.from("withdrawals").select("*").order("created_at", { ascending: false }).limit(50)).data ?? [],
  });
  const bal = Number(p?.balance ?? 0);
  const refEarn = Number(p?.referral_earnings ?? 0);
  const plan = p?.plan ?? "view";
  const switches = p?.plan_switches ?? 3;
  const pendingAmt = (wd ?? []).filter((w) => w.status === "pending" || w.status === "approved").reduce((s, w) => s + Number(w.amount), 0);

  async function switchPlan(next: "view" | "referral") {
    if (!p || next === plan) return;
    if (switches <= 0) { toast.error("No plan switches remaining"); return; }
    setBusy(true);
    const { error } = await supabase.rpc("switch_plan", { _plan: next });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`Switched to ${next === "view" ? "View-Based Plan" : "Signup Referral Plan"}`);
    setChanging(false);
    qc.invalidateQueries({ queryKey: ["profile"] });
  }

  async function withdraw(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.rpc("request_withdrawal", { _amount: Number(amount), _method: method, _details: details.trim() });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Withdrawal request submitted");
    setAmount(""); setDetails(""); setOpen(false);
    qc.invalidateQueries({ queryKey: ["profile"] });
    qc.invalidateQueries({ queryKey: ["my-withdrawals"] });
  }

  const sources = [
    { icon: Wallet, label: "Earnings", value: Math.max(bal - refEarn, 0), to: "/dashboard" as const },
    { icon: Users, label: "Referrals", value: refEarn, to: "/referrals" as const },
  ];
  const stats = [
    { icon: Clock, label: "On hold", value: pendingAmt, note: "Pending admin review", tone: "bg-file-audio/10 text-file-audio" },
    { icon: Wallet, label: "Available to withdraw", value: bal, tone: "bg-success/10 text-success" },
    { icon: CheckCircle2, label: "Paid", value: Number(p?.paid_total ?? 0), tone: "bg-primary/10 text-primary" },
  ];

  return (
    <div className="max-w-6xl">
      <h1 className="text-3xl font-bold">Earnings</h1>
      <p className="mt-1 text-muted-foreground">Your plan and payout history. <Link to="/website-financial-policy" className="text-primary underline">Creator &amp; financial policy</Link></p>

      <div className="mt-6"><EarningShareNotice /></div>

      <div className="mt-6 rounded-2xl border bg-card p-5">
        <div className="text-sm text-muted-foreground">Current balance</div>
        <div className="mt-1 text-3xl font-bold">{money(bal + pendingAmt)}</div>
        <div className="text-sm text-muted-foreground">On hold + available to withdraw, across all sources</div>
        <div className="mt-4 divide-y border-t">
          {sources.map((s) => (
            <Link key={s.label} to={s.to} className="flex items-center gap-4 py-4 hover:opacity-80">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-primary/10 text-primary"><s.icon className="h-5 w-5" /></span>
              <div className="flex-1"><div className="text-sm text-muted-foreground">{s.label}</div><div className="font-bold">{money(s.value)}</div></div>
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            </Link>
          ))}
        </div>
      </div>

      <h2 className="mt-8 text-lg font-semibold">Current balance</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="flex gap-4 rounded-2xl border bg-card p-5">
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${s.tone}`}><s.icon className="h-5 w-5" /></span>
            <div>
              <div className="text-sm text-muted-foreground">{s.label}</div>
              <div className="text-2xl font-bold">{money(s.value)}</div>
              {s.note && <div className="text-sm text-muted-foreground">{s.note}</div>}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-2xl border bg-card p-5">
        <div className="font-semibold">Withdraw</div>
        <div className="text-sm text-muted-foreground">Minimum $5.00 · Paid after admin review</div>
        <div className="mt-4 border-t pt-4">
          <Button className="h-11 rounded-xl px-6" disabled={bal < 5} onClick={() => setOpen(true)}>Request Withdrawal</Button>
          <p className="mt-3 text-sm text-muted-foreground">{bal < 5 ? "You need at least $5.00 available to request a payout." : `${money(bal)} available to withdraw.`}</p>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border bg-card p-5">
        <div className="text-sm text-muted-foreground">Your earnings</div>
        <div className="mt-1 text-lg font-bold">Views + Referrals</div>
        <div className="mt-4 space-y-3">
          {plans.map((pl) => (
            <div key={pl.id} className="flex items-center justify-between gap-4 rounded-xl border border-primary bg-primary/5 p-4">
              <div><div className="font-semibold">{pl.name}</div><div className="text-sm text-muted-foreground">{pl.desc}</div></div>
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary"><Check className="h-3 w-3" /> Active</span>
            </div>
          ))}
        </div>
      </div>

      <h2 className="mt-8 text-lg font-semibold">Payout history</h2>
      {(wd ?? []).length === 0 ? (
        <div className="mt-3 rounded-2xl border bg-card py-20 text-center">
          <Wallet className="mx-auto h-14 w-14 text-muted-foreground/60" strokeWidth={1.5} />
          <p className="mt-4 font-semibold">No payouts yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Your withdrawal requests will appear here.</p>
        </div>
      ) : (
        <div className="mt-3 divide-y rounded-2xl border bg-card">
          {(wd ?? []).map((w) => (
            <div key={w.id} className="flex items-center justify-between gap-4 p-4 text-sm">
              <div>
                <div className="font-semibold">{money(Number(w.amount))} · {payoutMethod(w.method)?.label ?? w.method.toUpperCase()}</div>
                <div className="text-xs text-muted-foreground">{new Date(w.created_at).toLocaleString()}{w.admin_note ? ` · ${w.admin_note}` : ""}</div>
              </div>
              <StatusBadge status={w.status} />
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Request Withdrawal</DialogTitle>
            <DialogDescription>{money(bal)} available · Minimum $5.00</DialogDescription>
          </DialogHeader>
          <form onSubmit={withdraw} className="space-y-4">
            <div>
              <label htmlFor="wd-amount" className="mb-1.5 block text-sm font-medium">Amount</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                <Input id="wd-amount" inputMode="decimal" type="number" step="0.01" min={5} max={bal} required placeholder="5.00" value={amount} onChange={(e) => setAmount(e.target.value)} className="h-12 rounded-xl pl-8 text-base" />
              </div>
            </div>
            <div>
              <span className="mb-1.5 block text-sm font-medium">Payout method</span>
              <div role="radiogroup" aria-label="Payout method" className="grid grid-cols-2 gap-2">
                {PAYOUT_METHODS.map((o) => (
                  <Button variant="outline" key={o.value} type="button" role="radio" aria-checked={method === o.value} onClick={() => setMethod(o.value)}
                    className={`h-11 rounded-xl border text-sm font-semibold transition-colors ${method === o.value ? "border-primary bg-primary/10 text-primary" : "bg-background text-muted-foreground"}`}>{o.label}</Button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="wd-details" className="mb-1.5 block text-sm font-medium">{payoutMethod(method)?.detailsLabel ?? "Payout details"}</label>
              <Input id="wd-details" required maxLength={300} className="h-12 rounded-xl text-base" placeholder={payoutMethod(method)?.placeholder} value={details} onChange={(e) => setDetails(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" className="text-primary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button className="h-11 rounded-xl px-6" disabled={busy}>{busy ? "Submitting..." : "Submit"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
