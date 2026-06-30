import { nanoid } from 'nanoid';
import { getDb } from './database.js';
import type { ConnectedChannel, GalleryAsset, GallerySearchFilters, IndexJob, JobType } from './types.js';

const nowSql = "updated_at = CURRENT_TIMESTAMP";

export class Repository {
  private db = getDb();

  upsertConnectedChannel(input: {
    guildId: string;
    guildName?: string | null;
    channelId: string;
    channelName?: string | null;
  }): ConnectedChannel {
    const existing = this.getChannelByGuild(input.guildId);
    const gallerySlug = existing?.gallerySlug ?? nanoid(12);
    const galleryToken = existing?.galleryToken ?? nanoid(32);

    this.db.prepare(`
      INSERT INTO connected_channels (
        guild_id, guild_name, channel_id, channel_name, gallery_slug, gallery_token, status
      ) VALUES (
        @guildId, @guildName, @channelId, @channelName, @gallerySlug, @galleryToken, 'active'
      )
      ON CONFLICT(guild_id) DO UPDATE SET
        guild_name = excluded.guild_name,
        channel_id = excluded.channel_id,
        channel_name = excluded.channel_name,
        status = 'active',
        ${nowSql}
    `).run({ ...input, gallerySlug, galleryToken });

    return this.getChannelByGuild(input.guildId)!;
  }

  getChannelByGuild(guildId: string): ConnectedChannel | null {
    return this.db.prepare(`
      SELECT
        id,
        guild_id as guildId,
        guild_name as guildName,
        channel_id as channelId,
        channel_name as channelName,
        gallery_slug as gallerySlug,
        gallery_token as galleryToken,
        status,
        last_indexed_message_id as lastIndexedMessageId,
        created_at as createdAt,
        updated_at as updatedAt
      FROM connected_channels
      WHERE guild_id = ?
    `).get(guildId) as ConnectedChannel | undefined ?? null;
  }

  getChannelBySlug(slug: string): ConnectedChannel | null {
    return this.db.prepare(`
      SELECT
        id,
        guild_id as guildId,
        guild_name as guildName,
        channel_id as channelId,
        channel_name as channelName,
        gallery_slug as gallerySlug,
        gallery_token as galleryToken,
        status,
        last_indexed_message_id as lastIndexedMessageId,
        created_at as createdAt,
        updated_at as updatedAt
      FROM connected_channels
      WHERE gallery_slug = ?
    `).get(slug) as ConnectedChannel | undefined ?? null;
  }

  disableChannel(guildId: string) {
    this.db.prepare(`
      UPDATE connected_channels SET status = 'disabled', ${nowSql}
      WHERE guild_id = ?
    `).run(guildId);
  }

  setLastIndexedMessage(guildId: string, messageId: string) {
    this.db.prepare(`
      UPDATE connected_channels SET last_indexed_message_id = ?, ${nowSql}
      WHERE guild_id = ?
    `).run(messageId, guildId);
  }

  enqueueJob(type: JobType, input: {
    guildId: string;
    channelId?: string | null;
    messageId?: string | null;
    payload?: unknown;
  }) {
    this.db.prepare(`
      INSERT INTO index_jobs(type, guild_id, channel_id, message_id, payload)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      type,
      input.guildId,
      input.channelId ?? null,
      input.messageId ?? null,
      JSON.stringify(input.payload ?? {}),
    );
  }

  claimNextJob(): IndexJob | null {
    const job = this.db.prepare(`
      SELECT
        id, type, status, guild_id as guildId, channel_id as channelId,
        message_id as messageId, payload, attempts, last_error as lastError,
        created_at as createdAt, updated_at as updatedAt
      FROM index_jobs
      WHERE status = 'queued'
      ORDER BY created_at ASC, id ASC
      LIMIT 1
    `).get() as IndexJob | undefined;

    if (!job) return null;

    const result = this.db.prepare(`
      UPDATE index_jobs
      SET status = 'running', attempts = attempts + 1, ${nowSql}
      WHERE id = ? AND status = 'queued'
    `).run(job.id);

    return result.changes === 1
      ? { ...job, status: 'running', attempts: job.attempts + 1 }
      : null;
  }

  completeJob(id: number) {
    this.db.prepare(`
      UPDATE index_jobs SET status = 'done', last_error = NULL, ${nowSql}
      WHERE id = ?
    `).run(id);
  }

  failJob(id: number, error: string, retry: boolean) {
    this.db.prepare(`
      UPDATE index_jobs SET status = ?, last_error = ?, ${nowSql}
      WHERE id = ?
    `).run(retry ? 'queued' : 'failed', error, id);
  }

  upsertDiscordMessage(input: {
    guildId: string;
    channelId: string;
    messageId: string;
    authorId?: string | null;
    authorName?: string | null;
    contentPreview?: string | null;
    discordMessageUrl?: string | null;
    createdAtDiscord?: string | null;
  }) {
    this.db.prepare(`
      INSERT INTO discord_messages (
        guild_id, channel_id, message_id, author_id, author_name,
        content_preview, discord_message_url, created_at_discord
      ) VALUES (
        @guildId, @channelId, @messageId, @authorId, @authorName,
        @contentPreview, @discordMessageUrl, @createdAtDiscord
      )
      ON CONFLICT(message_id) DO UPDATE SET
        author_id = excluded.author_id,
        author_name = excluded.author_name,
        content_preview = excluded.content_preview,
        discord_message_url = excluded.discord_message_url,
        created_at_discord = excluded.created_at_discord,
        ${nowSql}
    `).run(input);
  }

  upsertMediaAsset(asset: Omit<GalleryAsset, 'id' | 'createdAt' | 'updatedAt'> & { searchText: string }) {
    this.db.prepare(`
      INSERT INTO media_assets (
        guild_id, channel_id, message_id, attachment_id, discord_url, discord_message_url,
        filename, content_type, size_bytes, width, height, storage_path, thumbnail_path,
        sha256, status, author_id, author_name, message_created_at, generator, prompt,
        negative_prompt, model, loras_json, sampler, scheduler, seed, steps, cfg_scale,
        dimensions, raw_metadata_json, normalized_metadata_json, search_text
      ) VALUES (
        @guildId, @channelId, @messageId, @attachmentId, @discordUrl, @discordMessageUrl,
        @filename, @contentType, @sizeBytes, @width, @height, @storagePath, @thumbnailPath,
        @sha256, @status, @authorId, @authorName, @messageCreatedAt, @generator, @prompt,
        @negativePrompt, @model, @lorasJson, @sampler, @scheduler, @seed, @steps, @cfgScale,
        @dimensions, @rawMetadataJson, @normalizedMetadataJson, @searchText
      )
      ON CONFLICT(attachment_id) DO UPDATE SET
        discord_url = excluded.discord_url,
        discord_message_url = excluded.discord_message_url,
        filename = excluded.filename,
        content_type = excluded.content_type,
        size_bytes = excluded.size_bytes,
        width = excluded.width,
        height = excluded.height,
        storage_path = excluded.storage_path,
        thumbnail_path = excluded.thumbnail_path,
        sha256 = excluded.sha256,
        status = excluded.status,
        generator = excluded.generator,
        prompt = excluded.prompt,
        negative_prompt = excluded.negative_prompt,
        model = excluded.model,
        loras_json = excluded.loras_json,
        sampler = excluded.sampler,
        scheduler = excluded.scheduler,
        seed = excluded.seed,
        steps = excluded.steps,
        cfg_scale = excluded.cfg_scale,
        dimensions = excluded.dimensions,
        raw_metadata_json = excluded.raw_metadata_json,
        normalized_metadata_json = excluded.normalized_metadata_json,
        search_text = excluded.search_text,
        ${nowSql}
    `).run(asset);
  }

  hideAssetsByMessage(messageId: string) {
    this.db.prepare(`
      UPDATE media_assets SET status = 'hidden', ${nowSql}
      WHERE message_id = ?
    `).run(messageId);
  }

  countReadyAssets(guildId: string): number {
    const row = this.db.prepare(`
      SELECT COUNT(*) as count FROM media_assets
      WHERE guild_id = ? AND status = 'ready'
    `).get(guildId) as { count: number };
    return row.count;
  }

  countPendingJobs(guildId: string): number {
    const row = this.db.prepare(`
      SELECT COUNT(*) as count FROM index_jobs
      WHERE guild_id = ? AND status IN ('queued', 'running')
    `).get(guildId) as { count: number };
    return row.count;
  }

  searchGallery(channel: ConnectedChannel, filters: GallerySearchFilters): GalleryAsset[] {
    const clauses = ['guild_id = @guildId', 'channel_id = @channelId', "status = 'ready'"];
    const params: Record<string, unknown> = {
      guildId: channel.guildId,
      channelId: channel.channelId,
    };

    for (const key of ['generator', 'model', 'sampler', 'dimensions'] as const) {
      if (filters[key]) {
        clauses.push(`${snakeCase(key)} = @${key}`);
        params[key] = filters[key];
      }
    }

    if (filters.lora) {
      clauses.push('loras_json LIKE @lora');
      params.lora = `%${filters.lora}%`;
    }

    if (filters.date) {
      clauses.push('date(message_created_at) = date(@date)');
      params.date = filters.date;
    }

    if (filters.q) {
      clauses.push('search_text LIKE @q');
      params.q = `%${filters.q.toLowerCase()}%`;
    }

    return this.db.prepare(`
      SELECT ${assetSelectSql()}
      FROM media_assets
      WHERE ${clauses.join(' AND ')}
      ORDER BY message_created_at DESC, id DESC
      LIMIT 500
    `).all(params) as GalleryAsset[];
  }

  getAsset(channel: ConnectedChannel, assetId: number): GalleryAsset | null {
    return this.db.prepare(`
      SELECT ${assetSelectSql()}
      FROM media_assets
      WHERE id = ? AND guild_id = ? AND channel_id = ? AND status = 'ready'
    `).get(assetId, channel.guildId, channel.channelId) as GalleryAsset | undefined ?? null;
  }

  getFacets(channel: ConnectedChannel) {
    const facet = (column: string) => this.db.prepare(`
      SELECT ${column} as value, COUNT(*) as count
      FROM media_assets
      WHERE guild_id = ? AND channel_id = ? AND status = 'ready' AND ${column} IS NOT NULL AND ${column} != ''
      GROUP BY ${column}
      ORDER BY count DESC, value ASC
      LIMIT 100
    `).all(channel.guildId, channel.channelId);

    return {
      generators: facet('generator'),
      models: facet('model'),
      samplers: facet('sampler'),
      dimensions: facet('dimensions'),
    };
  }
}

function snakeCase(value: string) {
  return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function assetSelectSql() {
  return `
    id,
    guild_id as guildId,
    channel_id as channelId,
    message_id as messageId,
    attachment_id as attachmentId,
    discord_url as discordUrl,
    discord_message_url as discordMessageUrl,
    filename,
    content_type as contentType,
    size_bytes as sizeBytes,
    width,
    height,
    storage_path as storagePath,
    thumbnail_path as thumbnailPath,
    sha256,
    status,
    author_id as authorId,
    author_name as authorName,
    message_created_at as messageCreatedAt,
    generator,
    prompt,
    negative_prompt as negativePrompt,
    model,
    loras_json as lorasJson,
    sampler,
    scheduler,
    seed,
    steps,
    cfg_scale as cfgScale,
    dimensions,
    raw_metadata_json as rawMetadataJson,
    normalized_metadata_json as normalizedMetadataJson,
    created_at as createdAt,
    updated_at as updatedAt
  `;
}
