import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  TELEGRAM_BOTS,
  botLabel,
  buildAnnouncementText,
  overLimit,
  validDiscordChannel,
  validJoinUrl,
  validTelegramBot,
  validTelegramTarget,
} from "@/lib/channels";
import { site } from "@/lib/site";

const GATEWAY = "https://connector-gateway.lovable.dev";

type Delivery = { channel: string; status: string; via?: string; error?: string };

/** Publishable-key client for public reads only: no session, no secrets. */
function publishableClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("The website database is not configured on this server.");
  const opaque = key.startsWith("sb_publishable_") || key.startsWith("sb_secret_");
  return createClient(url, key, {
    global: { headers: opaque ? { apikey: key } : { Authorization: `Bearer ${key}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Which Telegram bot actually posts. Lovable Cloud uses the linked connector when
 * present; the owner's own server has no connector secrets, so it uses one of the
 * saved bot tokens — the admin picks which one, and the log records it.
 */
function telegramTokens(): Record<string, string | undefined> {
  return {
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
    TELEGRAM_PROFILE_BOT_TOKEN: process.env.TELEGRAM_PROFILE_BOT_TOKEN,
    TELEGRAM_VIDEO_UPLOADER_BOT_TOKEN: process.env.TELEGRAM_VIDEO_UPLOADER_BOT_TOKEN,
    TELEGRAM_OC_LINK_BOT_TOKEN: process.env.TELEGRAM_OC_LINK_BOT_TOKEN,
    TELEGRAM_TERABOX_BOT_TOKEN: process.env.TELEGRAM_TERABOX_BOT_TOKEN,
    TELEGRAM_DISK_BOT_TOKEN: process.env.TELEGRAM_DISK_BOT_TOKEN,
  };
}

async function postJson(url: string, headers: Record<string, string>, payload: unknown): Promise<string> {
  const response = await fetch(url, { method: "POST", headers, body: JSON.stringify(payload) });
  const raw = await response.text();
  if (!response.ok) throw new Error(`Delivery failed [${response.status}]: ${raw}`);
  const body = JSON.parse(raw) as { ok?: boolean; description?: string };
  if (body.ok === false) throw new Error(`Delivery failed: ${body.description ?? "unknown error"}`);
  return raw;
}

async function sendTelegram(text: string, target: string, botKey: string): Promise<string> {
  if (!text.trim() || !target) throw new Error("Telegram target is not configured.");

  const apiKey = process.env.LOVABLE_API_KEY;
  const connectionKey = process.env.TELEGRAM_API_KEY;
  if (apiKey && connectionKey) {
    await postJson(`${GATEWAY}/telegram/sendMessage`, {
      Authorization: `Bearer ${apiKey}`,
      "X-Connection-Api-Key": connectionKey,
      "Content-Type": "application/json",
    }, { chat_id: target, text });
    return "Linked Telegram connection";
  }

  const tokens = telegramTokens();
  const preferred = botKey && validTelegramBot(botKey) && tokens[botKey] ? botKey : "";
  const chosen = preferred || TELEGRAM_BOTS.map((b) => b.key).find((k) => tokens[k]) || "";
  const token = chosen ? tokens[chosen] : undefined;
  if (!token) throw new Error("No Telegram bot token is available on this server.");

  await postJson(`https://api.telegram.org/bot${token}/sendMessage`, {
    "Content-Type": "application/json",
  }, { chat_id: target, text });
  return botLabel(chosen);
}

async function sendDiscord(text: string, channelId: string): Promise<string> {
  if (!text.trim() || !channelId) throw new Error("Discord channel is not configured.");

  const apiKey = process.env.LOVABLE_API_KEY;
  const connectionKey = process.env.DISCORD_API_KEY;
  if (apiKey && connectionKey) {
    await postJson(`${GATEWAY}/discord/channels/${channelId}/messages`, {
      Authorization: `Bearer ${apiKey}`,
      "X-Connection-Api-Key": connectionKey,
      "Content-Type": "application/json",
    }, { content: text });
    return "Linked Discord connection";
  }

  const botToken = process.env.DISCORD_BOT_TOKEN;
  if (!botToken) throw new Error("Discord is not connected yet. Link the Discord connector, or set DISCORD_BOT_TOKEN on the server.");

  await postJson(`https://discord.com/api/v10/channels/${channelId}/messages`, {
    Authorization: `Bot ${botToken}`,
    "Content-Type": "application/json",
  }, { content: text });
  return "Discord bot";
}

async function requireAdmin(context: { supabase: { rpc: (fn: string, args: object) => Promise<{ data: unknown }> }; userId: string }) {
  const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!isAdmin) throw new Error("Forbidden");
}

async function readSettings(supabase: { from: (t: string) => { select: (c: string) => { maybeSingle: () => Promise<{ data: Record<string, unknown> | null }> } } }) {
  const { data } = await supabase.from("channel_settings").select("*").maybeSingle();
  return data ?? {};
}

const channelRow = (row: Record<string, unknown> | null) => ({
  title: String(row?.title ?? ''),
  body: String(row?.body ?? ''),
  channels: Array.isArray(row?.channels) ? (row!.channels as string[]) : [],
  status: String(row?.status ?? 'failed'),
  results: Array.isArray(row?.results) ? (row!.results as Delivery[]) : [],
  createdAt: String(row?.created_at ?? ''),
});

export const channelStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const settings = await readSettings(context.supabase);
    const tokens = telegramTokens();
    return {
      settings: {
        telegramTarget: String(settings.telegram_target ?? ""),
        telegramJoinUrl: String(settings.telegram_join_url ?? ""),
        discordChannelId: String(settings.discord_channel_id ?? ""),
        discordJoinUrl: String(settings.discord_join_url ?? ""),
        telegramBot: String(settings.telegram_bot ?? ""),
      },
      availableBots: TELEGRAM_BOTS.filter((b) => tokens[b.key]).map((b) => ({ key: b.key, label: b.label })),
      telegramConnected: Boolean(process.env.LOVABLE_API_KEY && process.env.TELEGRAM_API_KEY) || TELEGRAM_BOTS.some((b) => tokens[b.key]),
      discordConnected: Boolean(process.env.LOVABLE_API_KEY && process.env.DISCORD_API_KEY) || Boolean(process.env.DISCORD_BOT_TOKEN),
    };
  });

export const saveChannelSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    telegramTarget: z.string().max(64),
    telegramJoinUrl: z.string().max(300),
    discordChannelId: z.string().max(32),
    discordJoinUrl: z.string().max(300),
    telegramBot: z.string().max(64),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    if (data.telegramTarget && !validTelegramTarget(data.telegramTarget)) throw new Error("Telegram target must be @channelname or a -100… chat id.");
    if (data.telegramJoinUrl && !validJoinUrl(data.telegramJoinUrl)) throw new Error("Telegram join link must be an https://t.me/… address.");
    if (data.discordChannelId && !validDiscordChannel(data.discordChannelId)) throw new Error("Discord channel id must be the numeric channel id.");
    if (data.discordJoinUrl && !validJoinUrl(data.discordJoinUrl)) throw new Error("Discord join link must be an https://discord.com/… address.");
    if (data.telegramBot && !validTelegramBot(data.telegramBot)) throw new Error("Choose one of the available Telegram bots.");
    const { error } = await context.supabase.rpc("admin_set_channel_settings", {
      _telegram_target: data.telegramTarget,
      _telegram_join_url: data.telegramJoinUrl,
      _discord_channel_id: data.discordChannelId,
      _discord_join_url: data.discordJoinUrl,
      _telegram_bot: data.telegramBot,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const publishAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    title: z.string().max(120),
    body: z.string().min(1).max(3800),
    channels: z.array(z.enum(["telegram", "discord"])).min(1).max(2),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const settings = await readSettings(context.supabase);
    const telegramTarget = String(settings.telegram_target ?? "");
    const telegramBot = String(settings.telegram_bot ?? "");
    const discordChannelId = String(settings.discord_channel_id ?? "");
    if (data.channels.includes("telegram") && !validTelegramTarget(telegramTarget)) throw new Error("Set a Telegram target in channel settings first.");
    if (data.channels.includes("discord") && !validDiscordChannel(discordChannelId)) throw new Error("Set a Discord channel id in channel settings first.");

    const text = buildAnnouncementText(data.title, data.body, site.publicUrl);
    if (data.channels.includes("telegram") && overLimit(text, "telegram")) throw new Error("This message is too long for Telegram.");
    if (data.channels.includes("discord") && overLimit(text, "discord")) throw new Error("This message is too long for Discord (2000 characters).");

    const results: Delivery[] = [];
    if (data.channels.includes("telegram")) {
      try { results.push({ channel: "telegram", status: "sent", via: await sendTelegram(text, telegramTarget, telegramBot) }); }
      catch (error) { results.push({ channel: "telegram", status: "failed", error: (error as Error).message }); }
    }
    if (data.channels.includes("discord")) {
      try { results.push({ channel: "discord", status: "sent", via: await sendDiscord(text, discordChannelId) }); }
      catch (error) { results.push({ channel: "discord", status: "failed", error: (error as Error).message }); }
    }

    const status = results.every((r) => r.status === "sent") ? "sent" : results.some((r) => r.status === "sent") ? "partial" : "failed";
    const { error: insertError } = await context.supabase.from("announcements").insert({
      title: data.title.trim(), body: data.body.trim(), channels: data.channels,
      status, results, created_by: context.userId,
    });
    if (insertError) throw new Error(`Message was delivered but could not be logged: ${insertError.message}`);
    return { status, results };
  });

export const listAnnouncements = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const { data, error } = await supabaseQuery(context);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row: Record<string, unknown>) => channelRow(row));
  });

async function supabaseQuery(context: { supabase: { from: (t: string) => { select: (c: string) => { order: (c: string, o: object) => { limit: (n: number) => Promise<{ data: Record<string, unknown>[] | null; error: { message: string } | null }> } } } } }) {
  return context.supabase.from("announcements").select("*").order("created_at", { ascending: false }).limit(20);
}

/** Public /channels page: join links only, no destinations or tokens. */
export const publicChannelLinks = createServerFn({ method: "GET" })
  .handler(async () => {
    const { data, error } = await publishableClient().rpc("channel_links");
    if (error) throw new Error(error.message);
    const links = (data ?? {}) as { telegram?: string; discord?: string };
    return { telegram: links.telegram || "", discord: links.discord || "" };
  });
