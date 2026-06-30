export type ChannelStatus = 'active' | 'disabled';
export type MediaStatus = 'ready' | 'hidden' | 'failed';
export type JobType = 'backfill' | 'indexMessage' | 'deleteMessage';
export type JobStatus = 'queued' | 'running' | 'done' | 'failed';

export interface ConnectedChannel {
  id: number;
  guildId: string;
  guildName: string | null;
  channelId: string;
  channelName: string | null;
  gallerySlug: string;
  galleryToken: string;
  status: ChannelStatus;
  lastIndexedMessageId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IndexJob {
  id: number;
  type: JobType;
  status: JobStatus;
  guildId: string;
  channelId: string | null;
  messageId: string | null;
  payload: string;
  attempts: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GalleryAsset {
  id: number;
  guildId: string;
  channelId: string;
  messageId: string;
  attachmentId: string;
  discordUrl: string;
  discordMessageUrl: string | null;
  filename: string;
  contentType: string | null;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  storagePath: string;
  thumbnailPath: string | null;
  sha256: string;
  status: MediaStatus;
  authorId: string | null;
  authorName: string | null;
  messageCreatedAt: string | null;
  generator: string | null;
  prompt: string | null;
  negativePrompt: string | null;
  model: string | null;
  lorasJson: string;
  sampler: string | null;
  scheduler: string | null;
  seed: string | null;
  steps: number | null;
  cfgScale: number | null;
  dimensions: string | null;
  rawMetadataJson: string | null;
  normalizedMetadataJson: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GallerySearchFilters {
  q?: string;
  generator?: string;
  model?: string;
  lora?: string;
  sampler?: string;
  dimensions?: string;
  date?: string;
}
