import { describe, expect, it } from 'vitest';
import { getAttachmentFilename, isSupportedImageAttachment, safeFilename } from '../src/media/attachments.js';

describe('image attachment filtering', () => {
  it('accepts png, jpeg, and webp content types', () => {
    expect(isSupportedImageAttachment({ id: '1', url: 'https://cdn/x', contentType: 'image/png' })).toBe(true);
    expect(isSupportedImageAttachment({ id: '2', url: 'https://cdn/x', contentType: 'image/jpeg' })).toBe(true);
    expect(isSupportedImageAttachment({ id: '3', url: 'https://cdn/x', contentType: 'image/webp' })).toBe(true);
  });

  it('rejects videos, gifs, and audio', () => {
    expect(isSupportedImageAttachment({ id: '1', url: 'https://cdn/x.mp4', contentType: 'video/mp4' })).toBe(false);
    expect(isSupportedImageAttachment({ id: '2', url: 'https://cdn/x.gif', contentType: 'image/gif' })).toBe(false);
    expect(isSupportedImageAttachment({ id: '3', url: 'https://cdn/x.mp3', contentType: 'audio/mpeg' })).toBe(false);
  });

  it('falls back to filename extension', () => {
    expect(isSupportedImageAttachment({ id: '1', url: 'https://cdn/file.webp?ex=1', filename: 'file.webp' })).toBe(true);
    expect(getAttachmentFilename({ id: '2', url: 'https://cdn/fallback.png?x=1' })).toBe('fallback.png');
  });

  it('sanitizes filenames for local disk', () => {
    expect(safeFilename('a/b:c image.png')).toBe('a_b_c_image.png');
  });
});
