import { buildSearchText, dimensionsLabel, firstModel, normalizeLoras } from './searchDocument.js';

type BaseMetadata = Record<string, any>;
type MetadataEngineResult = {
  rawMetadata: unknown | null;
  metadata: BaseMetadata | null;
};

export interface ParsedImageRecord {
  rawMetadataJson: string | null;
  normalizedMetadataJson: string | null;
  generator: string | null;
  prompt: string | null;
  negativePrompt: string | null;
  model: string | null;
  loras: string[];
  sampler: string | null;
  scheduler: string | null;
  seed: string | null;
  steps: number | null;
  cfgScale: number | null;
  dimensions: string | null;
  searchText: string;
}

export async function parseStoredImage(input: {
  path: string;
  filename: string;
  authorName?: string | null;
  fallbackWidth?: number | null;
  fallbackHeight?: number | null;
}): Promise<ParsedImageRecord> {
  let result: MetadataEngineResult | null = null;
  try {
    const { parseImageFile } = await loadMetadataEngine();
    result = await parseImageFile(input.path);
  } catch {
    result = null;
  }

  const metadata = await resolveMetadata(result?.metadata ?? null);
  const model = firstModel(metadata);
  const loras = normalizeLoras(metadata?.loras);
  const dimensions = dimensionsLabel(metadata, {
    width: input.fallbackWidth,
    height: input.fallbackHeight,
  });

  return {
    rawMetadataJson: result?.rawMetadata ? JSON.stringify(result.rawMetadata) : null,
    normalizedMetadataJson: metadata ? JSON.stringify(metadata) : null,
    generator: metadata?.generator ?? null,
    prompt: metadata?.prompt ?? null,
    negativePrompt: metadata?.negative_prompt ?? metadata?.negativePrompt ?? null,
    model,
    loras,
    sampler: metadata?.sampler ?? null,
    scheduler: metadata?.scheduler ?? null,
    seed: metadata?.seed === undefined || metadata?.seed === null ? null : String(metadata.seed),
    steps: numberOrNull(metadata?.steps),
    cfgScale: numberOrNull(metadata?.cfg_scale ?? metadata?.cfgScale),
    dimensions,
    searchText: buildSearchText({
      filename: input.filename,
      authorName: input.authorName,
      metadata,
      model,
      loras,
      dimensions,
    }),
  };
}

function numberOrNull(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

async function loadMetadataEngine(): Promise<{ parseImageFile: (path: string) => Promise<MetadataEngineResult> }> {
  const moduleUrl = new URL('../../../invokeai-local-image-search/services/metadataEngine.ts', import.meta.url).href;
  return await import(moduleUrl) as { parseImageFile: (path: string) => Promise<MetadataEngineResult> };
}

async function resolveMetadata(value: unknown): Promise<BaseMetadata | null> {
  if (!value) return null;
  if (typeof (value as Promise<unknown>).then === 'function') {
    return await value as BaseMetadata;
  }
  return value as BaseMetadata;
}
