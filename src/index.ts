import { logger } from './config/logger.js';
import { Repository } from './db/repository.js';
import { startDiscordBot } from './discord/bot.js';
import { IndexWorker } from './worker/indexer.js';
import { startWebServer } from './web/server.js';

const repository = new Repository();

await startWebServer(repository);
const client = await startDiscordBot(repository);

const worker = new IndexWorker(client, repository);
worker.start();

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

async function shutdown() {
  logger.info('Shutting down.');
  worker.stop();
  client.destroy();
  process.exit(0);
}
