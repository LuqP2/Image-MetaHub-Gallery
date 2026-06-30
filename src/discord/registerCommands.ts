import { REST, Routes } from 'discord.js';
import { env, requireDiscordEnv } from '../config/env.js';
import { logger } from '../config/logger.js';
import { discordCommands } from './commands.js';

const { token, clientId, guildId } = requireDiscordEnv();
const rest = new REST({ version: '10' }).setToken(token);

if (guildId) {
  await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: discordCommands });
  logger.info({ guildId }, 'Registered guild slash commands.');
} else {
  await rest.put(Routes.applicationCommands(clientId), { body: discordCommands });
  logger.info({ baseUrl: env.PUBLIC_BASE_URL }, 'Registered global slash commands.');
}
