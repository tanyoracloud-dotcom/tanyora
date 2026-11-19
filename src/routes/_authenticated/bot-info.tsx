import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { ArrowUpRight, Copy, KeyRound, ShieldCheck, UserRound, Video, Link2, CloudDownload, HardDrive } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/site";
import { readTelegramKey } from "@/lib/telegram-account";
import botAvatar from "@/assets/tanyora-bot-avatar.jpg";
const accountOptions = queryOptions({ queryKey: ["telegram-account-api"], queryFn: async () => {
  const [key, connection] = await Promise.all([readTelegramKey(), supabase.from("telegram_accounts").select("connected_at").maybeSingle()]);
  if (connection.error) throw connection.error;
  return { key, connected: Boolean(connection.data) };
}});

export const Route = createFileRoute("/_authenticated/bot-info")({
  head: () => pageHead("Bot Info", "Connect your Tanyora account to official Telegram bots.", undefined, true),
  loader: ({ context }) => context.queryClient.ensureQueryData(accountOptions),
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
  const { data } = useSuspenseQuery(accountOptions);
  const icons = [UserRound, Video, Link2, CloudDownload, HardDrive];
  return <div className="bot-info mx-auto max-w-4xl space-y-8">
    <header className="flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-4"><img src={botAvatar} width={56} height={56} className="h-14 w-14 rounded-lg" alt="Tanyora Telegram" /><div><h1 className="font-semibold">Bot Info</h1><p className="mt-2 text-sm text-muted-foreground">Your Tanyora workspace on Telegram</p></div></div><span className="flex items-center gap-2 text-sm text-primary"><ShieldCheck className="h-4 w-4" aria-hidden="true" />{data.connected ? "Account connected" : "Ready to connect"}</span></header>
    <section className="space-y-4 border-y py-6">
      <h2 className="flex items-center gap-2 font-semibold"><KeyRound className="h-5 w-5 text-primary" aria-hidden="true" />Your API key</h2>
      <div className="flex min-w-0 items-center gap-3 rounded-lg border bg-card p-4"><code aria-label="Your API key" className="min-w-0 flex-1 break-all font-mono text-lg font-semibold">{data.key}</code><Button className="h-11 w-11 shrink-0" size="icon" aria-label="Copy API command" title="Copy API command" onClick={async () => { try { await navigator.clipboard.writeText(`/api ${data.key}`); toast.success("API command copied"); } catch { toast.error("Copy unavailable"); } }}><Copy className="h-4 w-4" /></Button></div>
      <p className="text-sm text-muted-foreground">Private account key · Never expires · Keep it confidential</p>
      <p className="text-sm">Connect in an official bot with <code className="font-mono text-primary">/api &lt;your key&gt;</code></p>
    </section>
    <section className="space-y-4"><div className="flex items-center justify-between"><h2 className="font-semibold">Official bots</h2><span className="text-xs text-muted-foreground">3 available</span></div>
    <div className="grid gap-4 sm:grid-cols-2">{bots.map(([name, handle, description, enabled], index) => {
      const Icon = icons[index] ?? Link2;
      return <article key={handle} className="bot-tile flex min-w-0 flex-col gap-4 rounded-lg border bg-card p-5"><div className="flex items-center justify-between"><div className="bot-emblem flex h-14 w-14 items-center justify-center rounded-lg border bg-accent text-primary"><Icon className="h-7 w-7" strokeWidth={1.7} aria-hidden="true" /></div><span className="text-xs font-medium text-muted-foreground">{enabled ? "Official" : "Coming soon"}</span></div><div><h3 className="font-semibold">{name}</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p></div>{enabled ? <Button asChild variant="outline" className="mt-auto h-11 justify-between"><a href={`https://t.me/${handle}`} target="_blank" rel="noopener noreferrer">Open bot<ArrowUpRight className="h-4 w-4" /></a></Button> : <Button disabled variant="outline" className="mt-auto h-11">Coming soon</Button>}</article>;
    })}</div></section>
  </div>;
}