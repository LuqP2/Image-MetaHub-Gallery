import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { env } from '../config/env.js';

let db: Database.Database | null = null;

export function getDb() {
  if (db) return db;

  fs.mkdirSync(path.dirname(env.DATABASE_PATH), { recursive: true });
  db = new Database(env.DATABASE_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  migrate(db);
  return db;
}

function migrate(database: Database.Database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS connected_channels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL UNIQUE,
      guild_name TEXT,
      channel_id TEXT NOT NULL,
      channel_name TEXT,
      gallery_slug TEXT NOT NULL UNIQUE,
      gallery_token TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'active',
      last_indexed_message_id TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS discord_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      message_id TEXT NOT NULL UNIQUE,
      author_id TEXT,
      author_name TEXT,
      content_preview TEXT,
      discord_message_url TEXT,
      created_at_discord TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS media_assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      message_id TEXT NOT NULL,
      attachment_id TEXT NOT NULL UNIQUE,
      discord_url TEXT NOT NULL,
      discord_message_url TEXT,
      filename TEXT NOT NULL,
      content_type TEXT,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      width INTEGER,
      height INTEGER,
      storage_path TEXT NOT NULL,
      thumbnail_path TEXT,
      sha256 TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ready',
      author_id TEXT,
      author_name TEXT,
      message_created_at TEXT,
      generator TEXT,
      prompt TEXT,
      negative_prompt TEXT,
      model TEXT,
      loras_json TEXT NOT NULL DEFAULT '[]',
      sampler TEXT,
      scheduler TEXT,
      seed TEXT,
      steps INTEGER,
      cfg_scale REAL,
      dimensions TEXT,
      raw_metadata_json TEXT,
      normalized_metadata_json TEXT,
      search_text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS index_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      guild_id TEXT NOT NULL,
      channel_id TEXT,
      message_id TEXT,
      payload TEXT NOT NULL DEFAULT '{}',
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_media_gallery ON media_assets(guild_id, channel_id, status, created_at);
    CREATE INDEX IF NOT EXISTS idx_media_filters ON media_assets(generator, model, sampler, dimensions);
    CREATE INDEX IF NOT EXISTS idx_jobs_pick ON index_jobs(status, created_at);
  `);
}
