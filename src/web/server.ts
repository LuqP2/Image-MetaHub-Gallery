import path from 'node:path';
import express from 'express';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { Repository } from '../db/repository.js';

export function createWebServer(repository = new Repository()) {
  const app = express();
  const publicDir = path.resolve('public');

  app.use('/static', express.static(publicDir, {
    immutable: true,
    maxAge: '1h',
  }));

  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/g/:slug', (req, res) => {
    const channel = repository.getChannelBySlug(req.params.slug);
    if (!channel || channel.status !== 'active' || req.query.token !== channel.galleryToken) {
      res.status(404).send('Gallery not found.');
      return;
    }

    res.sendFile(path.join(publicDir, 'index.html'));
  });

  app.get('/api/g/:slug', (req, res) => {
    const channel = requireGallery(repository, req.params.slug, String(req.query.token ?? ''));
    if (!channel) {
      res.status(404).json({ error: 'Gallery not found.' });
      return;
    }

    const assets = repository.searchGallery(channel, {
      q: stringQuery(req.query.q),
      generator: stringQuery(req.query.generator),
      model: stringQuery(req.query.model),
      lora: stringQuery(req.query.lora),
      sampler: stringQuery(req.query.sampler),
      dimensions: stringQuery(req.query.dimensions),
      date: stringQuery(req.query.date),
    });

    res.json({
      gallery: {
        slug: channel.gallerySlug,
        guildName: channel.guildName,
        channelName: channel.channelName,
      },
      assets: assets.map((asset) => ({
        id: asset.id,
        filename: asset.filename,
        authorName: asset.authorName,
        messageCreatedAt: asset.messageCreatedAt,
        generator: asset.generator,
        model: asset.model,
        sampler: asset.sampler,
        dimensions: asset.dimensions,
        prompt: asset.prompt,
        thumbnailUrl: `/asset/${asset.id}/thumb?slug=${channel.gallerySlug}&token=${encodeURIComponent(channel.galleryToken)}`,
      })),
    });
  });

  app.get('/api/g/:slug/facets', (req, res) => {
    const channel = requireGallery(repository, req.params.slug, String(req.query.token ?? ''));
    if (!channel) {
      res.status(404).json({ error: 'Gallery not found.' });
      return;
    }

    res.json(repository.getFacets(channel));
  });

  app.get('/api/g/:slug/assets/:assetId', (req, res) => {
    const channel = requireGallery(repository, req.params.slug, String(req.query.token ?? ''));
    if (!channel) {
      res.status(404).json({ error: 'Gallery not found.' });
      return;
    }

    const asset = repository.getAsset(channel, Number(req.params.assetId));
    if (!asset) {
      res.status(404).json({ error: 'Asset not found.' });
      return;
    }

    res.json({
      ...asset,
      loras: JSON.parse(asset.lorasJson || '[]'),
      imageUrl: `/asset/${asset.id}/original?slug=${channel.gallerySlug}&token=${encodeURIComponent(channel.galleryToken)}`,
      thumbnailUrl: `/asset/${asset.id}/thumb?slug=${channel.gallerySlug}&token=${encodeURIComponent(channel.galleryToken)}`,
      rawMetadata: asset.rawMetadataJson ? JSON.parse(asset.rawMetadataJson) : null,
      normalizedMetadata: asset.normalizedMetadataJson ? JSON.parse(asset.normalizedMetadataJson) : null,
    });
  });

  app.get('/asset/:assetId/:kind', (req, res) => {
    const channel = requireGallery(repository, String(req.query.slug ?? ''), String(req.query.token ?? ''));
    if (!channel) {
      res.status(404).send('Asset not found.');
      return;
    }

    const asset = repository.getAsset(channel, Number(req.params.assetId));
    if (!asset) {
      res.status(404).send('Asset not found.');
      return;
    }

    const filePath = req.params.kind === 'thumb' ? asset.thumbnailPath : asset.storagePath;
    if (!filePath) {
      res.status(404).send('Asset not found.');
      return;
    }

    res.sendFile(filePath);
  });

  return app;
}

export async function startWebServer(repository = new Repository()) {
  const app = createWebServer(repository);
  return new Promise<void>((resolve) => {
    app.listen(env.PORT, () => {
      logger.info({ port: env.PORT, baseUrl: env.PUBLIC_BASE_URL }, 'Web gallery server listening.');
      resolve();
    });
  });
}

function requireGallery(repository: Repository, slug: string, token: string) {
  const channel = repository.getChannelBySlug(slug);
  if (!channel || channel.status !== 'active' || channel.galleryToken !== token) return null;
  return channel;
}

function stringQuery(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}
