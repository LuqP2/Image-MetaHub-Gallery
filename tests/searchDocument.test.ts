import { describe, expect, it } from 'vitest';
import { buildSearchText, dimensionsLabel, firstModel, normalizeLoras } from '../src/media/searchDocument.js';

describe('search document helpers', () => {
  it('normalizes model, loras, and dimensions', () => {
    const metadata: any = {
      models: ['dream-model'],
      loras: [{ name: 'detail-lora' }, 'style-lora'],
      width: 1024,
      height: 768,
    };

    expect(firstModel(metadata)).toBe('dream-model');
    expect(normalizeLoras(metadata.loras)).toEqual(['detail-lora', 'style-lora']);
    expect(dimensionsLabel(metadata)).toBe('1024x768');
  });

  it('builds lower-case searchable text', () => {
    const text = buildSearchText({
      filename: 'Example.PNG',
      authorName: 'Luq',
      metadata: {
        generator: 'ComfyUI',
        prompt: 'A bright scene',
        sampler: 'Euler',
      } as any,
      model: 'ModelA',
      loras: ['LoraA'],
      dimensions: '512x512',
    });

    expect(text).toContain('example.png');
    expect(text).toContain('comfyui');
    expect(text).toContain('modela');
    expect(text).toContain('loraa');
  });
});
