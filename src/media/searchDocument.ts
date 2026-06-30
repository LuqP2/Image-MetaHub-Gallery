type BaseMetadata = Record<string, any>;

export function normalizeLoras(value: BaseMetadata['loras'] | undefined): string[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') {
        const record = item as Record<string, unknown>;
        return String(record.name || record.model || record.lora_name || '').trim();
      }
      return '';
    })
    .filter(Boolean);
}

export function firstModel(metadata: BaseMetadata | null): string | null {
  if (!metadata) return null;
  if (typeof metadata.model === 'string' && metadata.model.trim()) return metadata.model.trim();
  if (Array.isArray(metadata.models) && metadata.models[0]) return String(metadata.models[0]).trim();
  return null;
}

export function dimensionsLabel(metadata: BaseMetadata | null, fallback?: { width?: number | null; height?: number | null }) {
  const width = Number(metadata?.width || fallback?.width || 0);
  const height = Number(metadata?.height || fallback?.height || 0);
  return width > 0 && height > 0 ? `${width}x${height}` : null;
}

export function buildSearchText(input: {
  filename: string;
  authorName?: string | null;
  metadata: BaseMetadata | null;
  model?: string | null;
  loras: string[];
  dimensions?: string | null;
}) {
  const metadata = input.metadata;
  return [
    input.filename,
    input.authorName,
    metadata?.generator,
    metadata?.prompt,
    metadata?.negative_prompt,
    metadata?.negativePrompt,
    input.model,
    input.loras.join(' '),
    metadata?.sampler,
    metadata?.scheduler,
    metadata?.seed,
    metadata?.steps,
    metadata?.cfg_scale,
    input.dimensions,
  ]
    .filter((part) => part !== null && part !== undefined && String(part).trim() !== '')
    .join(' ')
    .toLowerCase();
}
