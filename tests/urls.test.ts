import { describe, expect, it } from 'vitest';
import { discordMessageUrl, galleryUrl } from '../src/discord/urls.js';

describe('urls', () => {
  it('builds private gallery urls', () => {
    expect(galleryUrl('abc', 'secret token')).toBe('http://localhost:3000/g/abc?token=secret%20token');
  });

  it('builds discord message urls', () => {
    expect(discordMessageUrl('guild', 'channel', 'message')).toBe('https://discord.com/channels/guild/channel/message');
  });
});
