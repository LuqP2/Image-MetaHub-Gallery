export interface DiscordImageAttachmentLike {
  id: string;
  name?: string | null;
  filename?: string | null;
  contentType?: string | null;
  content_type?: string | null;
  size?: number | null;
  url: string;
  width?: number | null;
  height?: number | null;
}

const SUPPORTED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const SUPPORTED_CONTENT_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export function getAttachmentFilename(attachment: DiscordImageAttachmentLike): string {
  return attachment.name || attachment.filename || attachment.url.split('/').pop()?.split('?')[0] || attachment.id;
}

export function getAttachmentContentType(attachment: DiscordImageAttachmentLike): string | null {
  return attachment.contentType || attachment.content_type || null;
}

export function isSupportedImageAttachment(attachment: DiscordImageAttachmentLike): boolean {
  const contentType = getAttachmentContentType(attachment)?.toLowerCase();
  if (contentType && SUPPORTED_CONTENT_TYPES.has(contentType)) {
    return true;
  }

  const filename = getAttachmentFilename(attachment).toLowerCase();
  return [...SUPPORTED_EXTENSIONS].some((extension) => filename.endsWith(extension));
}

export function safeFilename(filename: string): string {
  return filename.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 180) || 'image';
}
