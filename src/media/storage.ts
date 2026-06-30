import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { safeFilename } from './attachments.js';

export interface StoredImage {
  storagePath: string;
  sha256: string;
  bytes: number;
}

export class LocalStorage {
  constructor(
    private mediaDir = env.MEDIA_DIR,
    private thumbDir = env.THUMB_DIR,
  ) {}

  async ensureReady() {
    await fs.mkdir(this.mediaDir, { recursive: true });
    await fs.mkdir(this.thumbDir, { recursive: true });
  }

  async downloadImage(input: {
    url: string;
    guildId: string;
    attachmentId: string;
    filename: string;
    maxBytes: number;
  }): Promise<StoredImage> {
    await this.ensureReady();
    const response = await fetch(input.url);
    if (!response.ok) {
      throw new Error(`Failed to download attachment ${input.attachmentId}: HTTP ${response.status}`);
    }

    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > input.maxBytes) {
      throw new Error(`Attachment ${input.attachmentId} exceeds max size (${contentLength} bytes).`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    if (buffer.byteLength > input.maxBytes) {
      throw new Error(`Attachment ${input.attachmentId} exceeds max size (${buffer.byteLength} bytes).`);
    }

    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const targetDir = path.join(this.mediaDir, input.guildId);
    await fs.mkdir(targetDir, { recursive: true });

    const extension = path.extname(input.filename) || '.img';
    const target = path.join(targetDir, `${input.attachmentId}-${safeFilename(path.basename(input.filename, extension))}${extension}`);
    await fs.writeFile(target, buffer);

    return {
      storagePath: target,
      sha256,
      bytes: buffer.byteLength,
    };
  }

  thumbnailPath(guildId: string, attachmentId: string) {
    return path.join(this.thumbDir, guildId, `${attachmentId}.webp`);
  }
}
