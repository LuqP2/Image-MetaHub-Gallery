# Image MetaHub Discord Gallery MVP

Discord bot + private image gallery that indexes one showcase channel per guild.

## MVP Scope

- Images only: PNG, JPEG/JPG, and WebP.
- One connected channel per Discord guild.
- Backfills latest 1,000 messages by default.
- Caches originals and WebP thumbnails on local disk.
- Extracts metadata with `@image-metahub/metadata-engine`.
- Serves a private gallery URL with search, filters, and detail view.

## Setup

```bash
npm install
cp .env.example .env
npm run register
npm run dev
```

Required Discord bot permissions:

- View Channels
- Read Message History
- Send Messages
- Use Slash Commands

Required gateway intents in the Discord developer portal:

- Guilds
- Guild Messages

## Commands

- `/metahub connect channel:#showcase`
- `/metahub status`
- `/metahub disconnect`

## Notes

This is intentionally local/free-first. The `LocalStorage` and SQLite repository are isolated so they can be replaced by S3-compatible object storage and Postgres later.
