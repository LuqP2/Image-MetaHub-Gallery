import 'dotenv/config';
import path from 'node:path';
import { z } from 'zod';

const EnvSchema = z.object({
  DISCORD_TOKEN: z.string().optional(),
  DISCORD_CLIENT_ID: z.string().optional(),
  DISCORD_GUILD_ID: z.string().optional(),
  PUBLIC_BASE_URL: z.string().url().default('http://localhost:3000'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_PATH: z.string().default('./data/metahub-gallery.db'),
  MEDIA_DIR: z.string().default('./data/media'),
  THUMB_DIR: z.string().default('./data/thumbs'),
  BACKFILL_LIMIT: z.coerce.number().int().positive().default(1000),
  MAX_IMAGE_BYTES: z.coerce.number().int().positive().default(15 * 1024 * 1024),
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(2),
  LOG_LEVEL: z.string().default('info'),
});

const parsed = EnvSchema.parse(process.env);

export const env = {
  ...parsed,
  DATABASE_PATH: path.resolve(parsed.DATABASE_PATH),
  MEDIA_DIR: path.resolve(parsed.MEDIA_DIR),
  THUMB_DIR: path.resolve(parsed.THUMB_DIR),
};

export function requireDiscordEnv() {
  if (!env.DISCORD_TOKEN || !env.DISCORD_CLIENT_ID) {
    throw new Error('DISCORD_TOKEN and DISCORD_CLIENT_ID are required for Discord bot commands.');
  }

  return {
    token: env.DISCORD_TOKEN,
    clientId: env.DISCORD_CLIENT_ID,
    guildId: env.DISCORD_GUILD_ID,
  };
}
