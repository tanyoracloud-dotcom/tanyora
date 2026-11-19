import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const VIEW_RATE_PER_1000 = 4;

export function useEarningPercent() {
  return useQuery({
    queryKey: ["earning-percent"],
    queryFn: async () => {
      const { data, error } = await supabase.from("payout_settings").select("earning_percent, updated_at").maybeSingle();
      if (error) throw error;
      return { percent: Number(data?.earning_percent ?? 100), updatedAt: data?.updated_at ?? null };
    },
    staleTime: 60_000,
  });
}

/** Admin control: share of each eligible view's earning that is paid to creators. */
export function AdminEarningPercent() {
  const { data } = useEarningPercent();
  const qc = useQueryClient();
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (data) setValue(String(data.percent)); }, [data]);
  const n = Number(value);
  const valid = value !== "" && n >= 1 && n <= 100;
  async function save() {
    if (!valid) return;
    setSaving(true);
    const { error } = await supabase.rpc("admin_set_earning_percent", { _percent: n });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`Earning share set to ${n}%`);
    qc.invalidateQueries({ queryKey: ["earning-percent"] });
  }
  return (
    <div className="rounded-2xl border bg-card p-5">
      <p className="text-sm font-semibold">Creator earning share</p>
      <p className="mt-1 text-xs text-muted-foreground">Percentage of the {VIEW_RATE_PER_1000}.00 USD per 1,000 eligible views paid to creators. Applies to new views from the moment you save until you change it. Creators see this percentage on their Earnings page.</p>
      <div className="mt-4 flex items-center gap-2">
        <Input type="number" min={1} max={100} step={0.5} value={value} onChange={(e) => setValue(e.target.value)} className="w-28" aria-label="Earning share percent" />
        <span className="text-sm text-muted-foreground">%</span>
        <Button size="sm" className="rounded-xl" disabled={!valid || saving || n === data?.percent} onClick={save}>{saving ? "Saving…" : "Save"}</Button>
      </div>
      {valid && <p className="mt-2 text-xs text-muted-foreground">Creators earn {(VIEW_RATE_PER_1000 * n / 100).toFixed(2)} USD per 1,000 eligible views.</p>}
      {!valid && value !== "" && <p className="mt-2 text-xs text-destructive">Enter a value between 1 and 100.</p>}
    </div>
  );
}

/** Creator-facing disclosure of the current earning share. */
export function EarningShareNotice() {
  const { data } = useEarningPercent();
  if (!data) return null;
  return (
    <div className="rounded-2xl border bg-card p-4 text-sm">
      <p className="font-semibold">Current earning share: {data.percent}%</p>
      <p className="mt-1 text-xs text-muted-foreground">You currently earn {(VIEW_RATE_PER_1000 * data.percent / 100).toFixed(2)} USD per 1,000 eligible views ({data.percent}% of {VIEW_RATE_PER_1000}.00 USD). The share is set by Tanyora based on advertising revenue and may change; changes apply to new views only.</p>
    </div>
  );
}
