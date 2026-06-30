import { env } from '../config/env.js';

export function galleryUrl(slug: string, token: string) {
  const base = env.PUBLIC_BASE_URL.replace(/\/$/, '');
  return `${base}/g/${slug}?token=${encodeURIComponent(token)}`;
}

export function discordMessageUrl(guildId: string, channelId: string, messageId: string) {
  return `https://discord.com/channels/${guildId}/${channelId}/${messageId}`;
}
