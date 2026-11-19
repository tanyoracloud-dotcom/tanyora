// Pure, browser-safe helpers for website channel broadcasts.
// Telegram allows 4096 characters per message, Discord allows 2000.
export const TELEGRAM_LIMIT = 4096;
export const DISCORD_LIMIT = 2000;

const TELEGRAM_TARGET = /^(@[A-Za-z0-9_]{4,32}|-\d{4,16})$/;
const DISCORD_CHANNEL = /^\d{15,25}$/;

export function validTelegramTarget(value: string): boolean {
  return TELEGRAM_TARGET.test(value.trim());
}

export function validDiscordChannel(value: string): boolean {
  return DISCORD_CHANNEL.test(value.trim());
}

export function validJoinUrl(value: string): boolean {
  return /^https:\/\/(t\.me|discord\.com)\/[A-Za-z0-9_./+-]+$/.test(value.trim());
}

const BOLD_START = 0x1d400; // Mathematical Bold Capital A
const BOLD_FALLBACK = /[^A-Za-z0-9 ]/;

/** Unicode-bold a short ASCII heading so it stands out without markdown support. */
export function boldHeading(text: string): string {
  const clean = text.trim();
  if (!clean || BOLD_FALLBACK.test(clean)) return clean;
  return [...clean].map((c) => {
    const code = c.charCodeAt(0);
    if (code >= 65 && code <= 90) return String.fromCodePoint(BOLD_START + (code - 65));
    if (code >= 97 && code <= 122) return String.fromCodePoint(BOLD_START + 26 + (code - 97));
    if (code >= 48 && code <= 57) return String.fromCodePoint(BOLD_START + 52 + (code - 48));
    return c;
  }).join('');
}

/** Final broadcast text: bold heading, body, then the site link. */
export function buildAnnouncementText(title: string, body: string, link: string): string {
  const heading = boldHeading(title);
  const parts = [
    ...(heading ? [`\u{1f4e2} ${heading}`] : []),
    body.trim(),
    `🔗 ${link}`,
  ].filter(Boolean);
  return parts.join('\n\n');
}

export function overLimit(text: string, channel: 'telegram' | 'discord'): boolean {
  return [...text].length > (channel === 'telegram' ? TELEGRAM_LIMIT : DISCORD_LIMIT);
}

/**
 * Telegram bots the owner supplied for this site. Only the environment-variable
 * *names* live here — the tokens themselves stay in the server's secret store.
 */
export const TELEGRAM_BOTS = [
  { key: "TELEGRAM_BOT_TOKEN", label: "Default bot" },
  { key: "TELEGRAM_PROFILE_BOT_TOKEN", label: "Profile Information bot" },
  { key: "TELEGRAM_VIDEO_UPLOADER_BOT_TOKEN", label: "Video Uploader bot" },
  { key: "TELEGRAM_OC_LINK_BOT_TOKEN", label: "OC Link Converter bot" },
  { key: "TELEGRAM_TERABOX_BOT_TOKEN", label: "TeraBox Link Converter bot" },
  { key: "TELEGRAM_DISK_BOT_TOKEN", label: "Disk Link Converter bot" },
] as const;

export type TelegramBotKey = (typeof TELEGRAM_BOTS)[number]["key"];

export function validTelegramBot(value: string): boolean {
  return TELEGRAM_BOTS.some((bot) => bot.key === value.trim());
}

/** Human-readable name for a bot, used in the announcement log. */
export function botLabel(key: string): string {
  return TELEGRAM_BOTS.find((bot) => bot.key === key)?.label ?? "Telegram";
}
