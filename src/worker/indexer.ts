import type { Client, Message } from 'discord.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { Repository } from '../db/repository.js';
import type { IndexJob } from '../db/types.js';
import { getAttachmentContentType, getAttachmentFilename, isSupportedImageAttachment } from '../media/attachments.js';
import { parseStoredImage } from '../media/metadata.js';
import { LocalStorage } from '../media/storage.js';
import { generateThumbnail } from '../media/thumbnail.js';
import { discordMessageUrl } from '../discord/urls.js';
import { fetchBackfillPage, fetchMessage } from '../discord/bot.js';

export class IndexWorker {
  private running = false;
  private timers: NodeJS.Timeout[] = [];

  constructor(
    private client: Client,
    private repository = new Repository(),
    private storage = new LocalStorage(),
  ) {}

  start() {
    if (this.running) return;
    this.running = true;

    for (let index = 0; index < env.WORKER_CONCURRENCY; index += 1) {
      this.loop(index);
    }
  }

  stop() {
    this.running = false;
    for (const timer of this.timers) {
      clearTimeout(timer);
    }
    this.timers = [];
  }

  private async loop(workerId: number) {
    while (this.running) {
      const job = this.repository.claimNextJob();
      if (!job) {
        await this.sleep(750);
        continue;
      }

      try {
        logger.info({ workerId, jobId: job.id, type: job.type }, 'Processing index job.');
        await this.processJob(job);
        this.repository.completeJob(job.id);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        logger.warn({ workerId, jobId: job.id, error: message }, 'Index job failed.');
        this.repository.failJob(job.id, message, job.attempts < 3);
      }
    }
  }

  private async processJob(job: IndexJob) {
    if (job.type === 'backfill') {
      await this.backfill(job);
      return;
    }

    if (job.type === 'indexMessage') {
      if (!job.channelId || !job.messageId) throw new Error('indexMessage job missing channelId/messageId.');
      const message = await fetchMessage(this.client, job.channelId, job.messageId);
      if (message) await this.indexMessage(message);
      return;
    }

    if (job.type === 'deleteMessage') {
      if (!job.messageId) throw new Error('deleteMessage job missing messageId.');
      this.repository.hideAssetsByMessage(job.messageId);
    }
  }

  private async backfill(job: IndexJob) {
    if (!job.channelId) throw new Error('backfill job missing channelId.');
    const payload = JSON.parse(job.payload || '{}') as { limit?: number };
    const limit = Math.min(Math.max(payload.limit ?? env.BACKFILL_LIMIT, 1), env.BACKFILL_LIMIT);

    let before: string | undefined;
    let scanned = 0;
    let newestSeen: string | null = null;

    while (scanned < limit) {
      const page = await fetchBackfillPage(this.client, job.channelId, {
        before,
        limit: Math.min(100, limit - scanned),
      });

      if (page.size === 0) break;

      const messages = [...page.values()];
      if (!newestSeen && messages[0]) {
        newestSeen = messages[0].id;
      }

      for (const message of messages) {
        scanned += 1;
        before = message.id;

        if (message.guildId && message.attachments.some((attachment) => isSupportedImageAttachment(attachment))) {
          this.repository.enqueueJob('indexMessage', {
            guildId: message.guildId,
            channelId: message.channelId,
            messageId: message.id,
          });
        }
      }

      if (page.size < 100) break;
    }

    if (newestSeen) {
      this.repository.setLastIndexedMessage(job.guildId, newestSeen);
    }

    logger.info({ guildId: job.guildId, channelId: job.channelId, scanned }, 'Backfill queued message jobs.');
  }

  private async indexMessage(message: Message<true>) {
    const guildId = message.guildId;
    const discordUrl = discordMessageUrl(guildId, message.channelId, message.id);

    this.repository.upsertDiscordMessage({
      guildId,
      channelId: message.channelId,
      messageId: message.id,
      authorId: message.author?.id ?? null,
      authorName: message.author?.tag ?? message.author?.username ?? null,
      contentPreview: message.content?.slice(0, 500) ?? null,
      discordMessageUrl: discordUrl,
      createdAtDiscord: message.createdAt?.toISOString() ?? null,
    });

    for (const attachment of message.attachments.values()) {
      if (!isSupportedImageAttachment(attachment)) continue;

      const filename = getAttachmentFilename(attachment);
      const stored = await this.storage.downloadImage({
        url: attachment.url,
        guildId,
        attachmentId: attachment.id,
        filename,
        maxBytes: env.MAX_IMAGE_BYTES,
      });

      const thumbnailPath = this.storage.thumbnailPath(guildId, attachment.id);
      await generateThumbnail({
        sourcePath: stored.storagePath,
        targetPath: thumbnailPath,
      });

      const parsed = await parseStoredImage({
        path: stored.storagePath,
        filename,
        authorName: message.author?.tag ?? message.author?.username ?? null,
        fallbackWidth: attachment.width,
        fallbackHeight: attachment.height,
      });

      this.repository.upsertMediaAsset({
        guildId,
        channelId: message.channelId,
        messageId: message.id,
        attachmentId: attachment.id,
        discordUrl: attachment.url,
        discordMessageUrl: discordUrl,
        filename,
        contentType: getAttachmentContentType(attachment),
        sizeBytes: attachment.size ?? stored.bytes,
        width: attachment.width ?? null,
        height: attachment.height ?? null,
        storagePath: stored.storagePath,
        thumbnailPath,
        sha256: stored.sha256,
        status: 'ready',
        authorId: message.author?.id ?? null,
        authorName: message.author?.tag ?? message.author?.username ?? null,
        messageCreatedAt: message.createdAt?.toISOString() ?? null,
        generator: parsed.generator,
        prompt: parsed.prompt,
        negativePrompt: parsed.negativePrompt,
        model: parsed.model,
        lorasJson: JSON.stringify(parsed.loras),
        sampler: parsed.sampler,
        scheduler: parsed.scheduler,
        seed: parsed.seed,
        steps: parsed.steps,
        cfgScale: parsed.cfgScale,
        dimensions: parsed.dimensions,
        rawMetadataJson: parsed.rawMetadataJson,
        normalizedMetadataJson: parsed.normalizedMetadataJson,
        searchText: parsed.searchText,
      });
    }
  }

  private sleep(ms: number) {
    return new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, ms);
      this.timers.push(timer);
    });
  }
}
