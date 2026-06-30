import {
  ChannelType,
  Client,
  Events,
  GatewayIntentBits,
  PermissionFlagsBits,
  type ChatInputCommandInteraction,
  type Message,
  type PartialMessage,
  type TextChannel,
} from 'discord.js';
import { env, requireDiscordEnv } from '../config/env.js';
import { logger } from '../config/logger.js';
import { Repository } from '../db/repository.js';
import { isSupportedImageAttachment } from '../media/attachments.js';
import { galleryUrl } from './urls.js';

export function createDiscordClient(repository = new Repository()) {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
    ],
  });

  client.once(Events.ClientReady, (readyClient) => {
    logger.info({ user: readyClient.user.tag }, 'Discord bot ready.');
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand() || interaction.commandName !== 'metahub') return;

    try {
      await handleMetahubCommand(interaction, repository);
    } catch (error) {
      logger.error({ error }, 'Failed to handle metahub command.');
      const content = error instanceof Error ? error.message : 'Unexpected error.';
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply({ content });
      } else {
        await interaction.reply({ content, ephemeral: true });
      }
    }
  });

  client.on(Events.MessageCreate, async (message) => {
    if (!message.guildId || message.author.bot) return;
    const channel = repository.getChannelByGuild(message.guildId);
    if (!channel || channel.status !== 'active' || channel.channelId !== message.channelId) return;

    if (message.attachments.some((attachment) => isSupportedImageAttachment(attachment))) {
      repository.enqueueJob('indexMessage', {
        guildId: message.guildId,
        channelId: message.channelId,
        messageId: message.id,
      });
    }
  });

  client.on(Events.MessageDelete, async (message: Message | PartialMessage) => {
    if (!message.guildId || !message.id) return;
    const channel = repository.getChannelByGuild(message.guildId);
    if (!channel || channel.channelId !== message.channelId) return;

    repository.enqueueJob('deleteMessage', {
      guildId: message.guildId,
      channelId: message.channelId,
      messageId: message.id,
    });
  });

  return client;
}

export async function startDiscordBot(repository = new Repository()) {
  const { token } = requireDiscordEnv();
  const client = createDiscordClient(repository);
  await client.login(token);
  return client;
}

async function handleMetahubCommand(interaction: ChatInputCommandInteraction, repository: Repository) {
  if (!interaction.guildId || !interaction.guild) {
    await interaction.reply({ content: 'Use this command inside a Discord server.', ephemeral: true });
    return;
  }

  const subcommand = interaction.options.getSubcommand();
  if (subcommand === 'connect') {
    await handleConnect(interaction, repository);
  } else if (subcommand === 'status') {
    await handleStatus(interaction, repository);
  } else if (subcommand === 'disconnect') {
    await handleDisconnect(interaction, repository);
  }
}

async function handleConnect(interaction: ChatInputCommandInteraction, repository: Repository) {
  await interaction.deferReply({ ephemeral: true });
  assertAdmin(interaction);

  const channel = interaction.options.getChannel('channel', true);
  if (channel.type !== ChannelType.GuildText) {
    throw new Error('Only text channels are supported in the MVP.');
  }

  const connected = repository.upsertConnectedChannel({
    guildId: interaction.guildId!,
    guildName: interaction.guild?.name ?? null,
    channelId: channel.id,
    channelName: channel.name,
  });

  repository.enqueueJob('backfill', {
    guildId: connected.guildId,
    channelId: connected.channelId,
    payload: { limit: env.BACKFILL_LIMIT },
  });

  await interaction.editReply({
    content: [
      `Connected #${channel.name}.`,
      `Backfill queued for latest ${env.BACKFILL_LIMIT} messages.`,
      `Gallery: ${galleryUrl(connected.gallerySlug, connected.galleryToken)}`,
    ].join('\n'),
  });
}

async function handleStatus(interaction: ChatInputCommandInteraction, repository: Repository) {
  await interaction.deferReply({ ephemeral: true });
  const channel = repository.getChannelByGuild(interaction.guildId!);
  if (!channel || channel.status !== 'active') {
    await interaction.editReply('No active Image MetaHub gallery is connected for this server.');
    return;
  }

  const indexed = repository.countReadyAssets(channel.guildId);
  const pending = repository.countPendingJobs(channel.guildId);
  await interaction.editReply([
    `Connected channel: <#${channel.channelId}>`,
    `Indexed images: ${indexed}`,
    `Pending jobs: ${pending}`,
    `Last indexed message: ${channel.lastIndexedMessageId ?? 'none yet'}`,
    `Gallery: ${galleryUrl(channel.gallerySlug, channel.galleryToken)}`,
  ].join('\n'));
}

async function handleDisconnect(interaction: ChatInputCommandInteraction, repository: Repository) {
  await interaction.deferReply({ ephemeral: true });
  assertAdmin(interaction);
  repository.disableChannel(interaction.guildId!);
  await interaction.editReply('Image MetaHub gallery disabled for this server.');
}

function assertAdmin(interaction: ChatInputCommandInteraction) {
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    throw new Error('Only server administrators can manage Image MetaHub gallery connections.');
  }
}

export async function fetchMessage(client: Client, channelId: string, messageId: string): Promise<Message<true> | null> {
  const channel = await client.channels.fetch(channelId);
  if (!channel || channel.type !== ChannelType.GuildText) return null;
  return await (channel as TextChannel).messages.fetch(messageId).catch(() => null);
}

export async function fetchBackfillPage(
  client: Client,
  channelId: string,
  options: { before?: string; limit: number },
) {
  const channel = await client.channels.fetch(channelId);
  if (!channel || channel.type !== ChannelType.GuildText) {
    throw new Error('Connected channel is no longer available or is not a text channel.');
  }

  return await (channel as TextChannel).messages.fetch({
    limit: Math.min(options.limit, 100),
    before: options.before,
  });
}
