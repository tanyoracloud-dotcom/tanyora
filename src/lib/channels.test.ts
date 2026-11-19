import { describe, expect, it } from 'vitest';
import {
  boldHeading, botLabel, buildAnnouncementText, DISCORD_LIMIT, overLimit, TELEGRAM_BOTS, TELEGRAM_LIMIT,
  validDiscordChannel, validJoinUrl, validTelegramBot, validTelegramTarget,
} from './channels';

describe('channel destinations', () => {
  it('accepts @handles and negative chat ids only', () => {
    expect(validTelegramTarget(' @tanyora ')).toBe(true);
    expect(validTelegramTarget('-1001234567890')).toBe(true);
    expect(validTelegramTarget('tanyora')).toBe(false);
    expect(validTelegramTarget('@ab')).toBe(false);
    expect(validTelegramTarget('@bad-name')).toBe(false);
  });

  it('accepts only numeric discord channel ids', () => {
    expect(validDiscordChannel(' 123456789012345678 ')).toBe(true);
    expect(validDiscordChannel('12345')).toBe(false);
    expect(validDiscordChannel('abc')).toBe(false);
  });

  it('accepts only https t.me and discord.gg style join links', () => {
    expect(validJoinUrl('https://t.me/tanyora')).toBe(true);
    expect(validJoinUrl('https://discord.com/invite/abc123')).toBe(true);
    expect(validJoinUrl('http://t.me/tanyora')).toBe(false);
    expect(validJoinUrl('https://evil.example/t.me/x')).toBe(false);
  });
});

describe('telegram bot choice', () => {
  it('accepts only the bots this site owns', () => {
    expect(validTelegramBot('TELEGRAM_TERABOX_BOT_TOKEN')).toBe(true);
    expect(validTelegramBot('TELEGRAM_TERABOX_BOT_TOKEN ')).toBe(true);
    expect(validTelegramBot('OPENAI_API_KEY')).toBe(false);
    expect(validTelegramBot('')).toBe(false);
    expect(TELEGRAM_BOTS.length).toBe(6);
  });

  it('names a bot for the announcement log', () => {
    expect(botLabel('TELEGRAM_DISK_BOT_TOKEN')).toBe('Disk Link Converter bot');
    expect(botLabel('SOMETHING_UNKNOWN')).toBe('Telegram');
  });
});

describe('announcement text', () => {  it('bolds ascii headings and leaves other scripts untouched', () => {
    expect(boldHeading('Earnings Update')).toBe('\u{1d404}\u{1d41a}\u{1d42b}\u{1d427}\u{1d422}\u{1d427}\u{1d420}\u{1d42c}\u{20}\u{1d414}\u{1d429}\u{1d41d}\u{1d41a}\u{1d42d}\u{1d41e}');
    expect(boldHeading('नया अपडेट')).toBe('नया अपडेट');
    expect(boldHeading('  ')).toBe('');
  });

  it('builds heading, body and site link in one broadcast', () => {
    const text = buildAnnouncementText('Update', 'Views are live.', 'https://tanyora.com');
    expect(text.startsWith('\u{1f4e2} ')).toBe(true);
    expect(text).toContain('Views are live.');
    expect(text.endsWith('\n\n🔗 https://tanyora.com')).toBe(true);
  });

  it('omits the heading when the title is empty', () => {
    expect(buildAnnouncementText('', 'Body only', 'https://tanyora.com'))
      .toBe('Body only\n\n🔗 https://tanyora.com');
  });

  it('measures limits per channel', () => {
    expect(overLimit('x'.repeat(DISCORD_LIMIT), 'discord')).toBe(false);
    expect(overLimit('x'.repeat(DISCORD_LIMIT + 1), 'discord')).toBe(true);
    expect(overLimit('x'.repeat(DISCORD_LIMIT + 1), 'telegram')).toBe(false);
    expect(overLimit('x'.repeat(TELEGRAM_LIMIT + 1), 'telegram')).toBe(true);
  });
});
