import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Send, MessageSquare, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { channelStatus, listAnnouncements, publishAnnouncement, saveChannelSettings } from "@/lib/channels.functions";
import { boldHeading, buildAnnouncementText, overLimit } from "@/lib/channels";
import { site } from "@/lib/site";

const fmt = (d: string) => new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

export function ChannelsTab() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["admin-channel-status"], queryFn: channelStatus });
  const { data: history } = useQuery({ queryKey: ["admin-announcements"], queryFn: listAnnouncements });
  const save = useServerFn(saveChannelSettings);
  const publish = useServerFn(publishAnnouncement);

  const [targets, setTargets] = useState({ telegramTarget: "", telegramJoinUrl: "", discordChannelId: "", discordJoinUrl: "", telegramBot: "" });
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [channels, setChannels] = useState<{ telegram: boolean; discord: boolean }>({ telegram: true, discord: false });
  const [savingSettings, setSavingSettings] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => { if (data) setTargets(data.settings); }, [data]);

  const text = buildAnnouncementText(title, body, site.publicUrl);
  const telegramOn = channels.telegram && !!targets.telegramTarget;
  const discordOn = channels.discord && !!targets.discordChannelId;
  const tooLong = (telegramOn && overLimit(text, "telegram")) || (discordOn && overLimit(text, "discord"));
  const canSend = text.trim().length > 0 && (telegramOn || discordOn) && !tooLong && !sending;

  async function saveTargets() {
    setSavingSettings(true);
    try {
      await save({ data: targets });
      toast.success("Channel destinations saved");
      qc.invalidateQueries({ queryKey: ["admin-channel-status"] });
    } catch (error) { toast.error((error as Error).message); }
    finally { setSavingSettings(false); }
  }

  async function send() {
    if (!canSend) return;
    setSending(true);
    try {
      const chosen = [channels.telegram && "telegram", channels.discord && "discord"].filter(Boolean) as ("telegram" | "discord")[];
      const result = await publish({ data: { title, body, channels: chosen } });
      const failed = result.results.filter((r) => r.status === "failed");
      if (failed.length) toast.error(failed.map((f) => `${f.channel}: ${f.error}`).join(" · "));
      else toast.success(`Published to ${chosen.join(" and ")}`);
      qc.invalidateQueries({ queryKey: ["admin-announcements"] });
    } catch (error) { toast.error((error as Error).message); }
    finally { setSending(false); }
  }

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-24 w-full rounded-2xl" /><Skeleton className="h-48 w-full rounded-2xl" /></div>;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border bg-card p-5">
        <p className="text-sm font-semibold">Where announcements are posted</p>
        <p className="mt-1 text-xs text-muted-foreground">Telegram accepts @channelname or a -100… chat id — the bot must be an admin of that channel. Discord accepts the numeric channel id — the bot must have Send Messages there. Join links appear on the public channels page.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs"><span className="font-medium">Telegram target</span>
            <Input value={targets.telegramTarget} onChange={(e) => setTargets({ ...targets, telegramTarget: e.target.value })} placeholder="@tanyora" /></label>
          <label className="space-y-1 text-xs"><span className="font-medium">Telegram join link</span>
            <Input value={targets.telegramJoinUrl} onChange={(e) => setTargets({ ...targets, telegramJoinUrl: e.target.value })} placeholder="https://t.me/tanyora" /></label>
          <label className="space-y-1 text-xs"><span className="font-medium">Discord channel id</span>
            <Input value={targets.discordChannelId} onChange={(e) => setTargets({ ...targets, discordChannelId: e.target.value })} placeholder="123456789012345678" /></label>
          <label className="space-y-1 text-xs"><span className="font-medium">Discord join link</span>
            <Input value={targets.discordJoinUrl} onChange={(e) => setTargets({ ...targets, discordJoinUrl: e.target.value })} placeholder="https://discord.com/invite/…" /></label>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs"><span className="font-medium">Telegram bot that posts</span>
            <select value={targets.telegramBot} onChange={(e) => setTargets({ ...targets, telegramBot: e.target.value })}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm">
              <option value="">Any available bot</option>
              {(data?.availableBots ?? []).map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}
            </select>
          </label>
          <p className="self-end pb-1 text-xs text-muted-foreground">{(data?.availableBots ?? []).length === 0 ? "No Telegram bot token is available on this server yet." : "Only bots whose token is saved on this server appear here."}</p>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button size="sm" className="rounded-xl" disabled={savingSettings} onClick={saveTargets}>{savingSettings ? "Saving…" : "Save destinations"}</Button>
          <span className={`text-xs ${data?.telegramConnected ? "text-primary" : "text-destructive"}`}>Telegram {data?.telegramConnected ? "connected" : "not connected"}</span>
          <span className={`text-xs ${data?.discordConnected ? "text-primary" : "text-destructive"}`}>Discord {data?.discordConnected ? "connected" : "not connected"}</span>
        </div>
      </div>

      <div className="rounded-2xl border bg-card p-5">
        <p className="text-sm font-semibold">New announcement</p>
        <div className="mt-3 space-y-3">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Heading (optional, shown in bold)" maxLength={120} />
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={6} placeholder="Write the update…" />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" className="rounded-xl" disabled={!title.trim()} onClick={() => setTitle(boldHeading(title))}><MessageSquare className="h-3.5 w-3.5" />Bold heading</Button>
            {["🎉", "🔥", "💸", "📢", "⚡", "✅"].map((e) => (
              <Button key={e} size="sm" variant="outline" className="rounded-xl px-2.5" onClick={() => setBody(`${body}${e}`)}>{e}</Button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {(["telegram", "discord"] as const).map((c) => (
              <button key={c} onClick={() => setChannels({ ...channels, [c]: !channels[c] })}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium capitalize ${channels[c] ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground"}`}>{c}</button>
            ))}
          </div>
        </div>
        <div className="mt-4">
          <p className="text-xs font-medium text-muted-foreground">Preview</p>
          <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-muted/50 p-3 text-xs">{text || "Your message will appear here."}</pre>
          <p className="mt-2 text-xs text-muted-foreground">{[...text].length} characters{discordOn ? ` · Discord limit 2000` : " · Telegram limit 4096"}</p>
          {tooLong && <p className="mt-1 text-xs text-destructive">Too long for the selected channel — shorten the message.</p>}
        </div>
        <Button className="mt-4 rounded-xl" disabled={!canSend} onClick={send}>
          <Send className="h-4 w-4" />{sending ? "Publishing…" : "Publish now"}
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-card">
        <div className="flex items-center gap-2 border-b p-4">
          <Megaphone className="h-4 w-4 text-primary" /><p className="text-sm font-semibold">Announcement history</p>
          <Button variant="ghost" size="sm" className="ml-auto rounded-xl" onClick={() => qc.invalidateQueries({ queryKey: ["admin-announcements"] })}><RefreshCw className="h-3.5 w-3.5" /></Button>
        </div>
        {(history ?? []).length === 0 ? <p className="p-10 text-center text-sm text-muted-foreground">Nothing published yet.</p> : (
          <ul className="divide-y">
            {(history ?? []).map((a) => (
              <li key={a.createdAt + a.title} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{a.title || a.body.slice(0, 40)}</p>
                    <p className="text-xs text-muted-foreground">{fmt(a.createdAt)} · {a.channels.join(", ")}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium capitalize ${a.status === "sent" ? "bg-primary/10 text-primary" : a.status === "partial" ? "bg-amber-500/10 text-amber-600" : "bg-destructive/10 text-destructive"}`}>{a.status}</span>
                </div>
                <p className="line-clamp-3 whitespace-pre-line rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">{a.body}</p>
                {a.results.filter((r) => r.status === "sent").map((r) => (
                  <p key={`ok-${r.channel}`} className="text-xs text-muted-foreground">{r.channel} delivered via {r.via ?? "the configured connection"}</p>
                ))}
                {a.results.filter((r) => r.status === "failed").map((r) => (
                  <p key={r.channel} className="text-xs text-destructive">{r.channel}: {r.error}</p>
                ))}
                <Button size="sm" variant="outline" className="rounded-xl" onClick={() => { setTitle(a.title); setBody(a.body); }}>
                  <Send className="h-3.5 w-3.5" />Publish again
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
