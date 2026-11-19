import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Copy, Link2, Send, Unplug } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/site";

export const Route = createFileRoute("/_authenticated/bot-info")({
  head: () => pageHead("Bot Info", "Connect your Tanyora account to official Telegram bots.", undefined, true),
  component: BotInfo,
});
const bots = [
  ["Profile Information", "tanyora_profileinfo_bot", "Account, files, views and referral commission", true],
  ["Video Uploader", "tanyora_videouploder_bot", "Upload videos to your Tanyora library", true],
  ["OC Link Converter", "tanyora_linkconverter_bot", "Create your own link to a Tanyora file", true],
  ["TeraBox Converter", "tb_to_tanyora_linkconverter_bot", "Coming soon", false],
  ["Disk Converter", "dw_to_tanyora_linkconverter_bot", "Coming soon", false],
] as const;
function BotInfo() {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const connection = useQuery({ queryKey: ["telegram-connection"], queryFn: async () => {
    const { data, error } = await supabase.from("telegram_accounts").select("connected_at").maybeSingle();
    if (error) throw error;
    return data;
  }});
  async function generate() {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("create_telegram_pairing");
      if (error) throw error;
      setCode(data);
    } catch { toast.error("Could not create connection code. Please retry."); }
    finally { setBusy(false); }
  }
  async function disconnect() {
    if (!confirm("Disconnect all Telegram bots from your account?")) return;
    const { error } = await supabase.from("telegram_accounts").delete().not("user_id", "is", null);
    if (error) { toast.error("Could not disconnect"); return; }
    setCode(""); await connection.refetch(); toast.success("Telegram disconnected");
  }
  return <div className="mx-auto max-w-3xl space-y-6">
    <header><h1 className="text-2xl font-semibold">Bot Info</h1><p className="mt-1 text-sm text-muted-foreground">Your Tanyora account on Telegram</p></header>
    <section className="space-y-4 border-b pb-6">
      <h2 className="flex items-center gap-2 font-semibold"><Link2 className="h-5 w-5 text-primary" />Account connection</h2>
      <p className="text-sm text-muted-foreground">{connection.data ? "Telegram connected" : "Not connected"}. Connection codes expire after 10 minutes and work once. Connect in a private bot chat with /api followed by your code. All official bots then use the same connected account.</p>
      {connection.isError && <p className="text-sm text-destructive">Connection status unavailable. Please refresh.</p>}
      <div className="flex flex-wrap gap-3"><Button disabled={busy} onClick={generate}><Link2 className="h-4 w-4" />{busy ? "Creating…" : "Create connection code"}</Button>{connection.data && <Button variant="outline" onClick={disconnect}><Unplug className="h-4 w-4" />Disconnect</Button>}</div>
      {code && <div className="flex min-w-0 items-center gap-2 rounded-lg border bg-card p-3"><code className="min-w-0 flex-1 break-all text-sm">/api {code}</code><Button size="icon" variant="outline" aria-label="Copy connection command" onClick={async () => { try { await navigator.clipboard.writeText(`/api ${code}`); toast.success("Command copied"); } catch { toast.error("Copy unavailable"); } }}><Copy className="h-4 w-4" /></Button></div>}
    </section>
    <h2 className="font-semibold">Official Telegram bots</h2>
    <div className="grid gap-3 sm:grid-cols-2">{bots.map(([name, handle, description, enabled]) => <article key={handle} className="flex flex-col items-start gap-3 rounded-lg border bg-card p-4"><Send className="h-6 w-6 text-primary" /><h3 className="font-semibold">{name}</h3><p className="text-sm text-muted-foreground">{description}</p><Button asChild variant="outline" className="mt-auto"><a href={`https://t.me/${handle}`} target="_blank" rel="noopener noreferrer">{enabled ? "Open bot" : "View bot"}<Send className="h-4 w-4" /></a></Button></article>)}</div>
  </div>;
}