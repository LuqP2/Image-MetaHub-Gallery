import { ChannelType, SlashCommandBuilder } from 'discord.js';

export const metahubCommand = new SlashCommandBuilder()
  .setName('metahub')
  .setDescription('Manage Image MetaHub Discord gallery indexing.')
  .addSubcommand((subcommand) =>
    subcommand
      .setName('connect')
      .setDescription('Connect one image showcase channel to a private gallery.')
      .addChannelOption((option) =>
        option
          .setName('channel')
          .setDescription('The Discord channel to index.')
          .addChannelTypes(ChannelType.GuildText)
          .setRequired(true),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('status')
      .setDescription('Show indexing status for this server.'),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('disconnect')
      .setDescription('Disable indexing and hide this server gallery.'),
  );

export const discordCommands = [metahubCommand.toJSON()];
