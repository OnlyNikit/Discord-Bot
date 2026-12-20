// /slowmode - Admin: set slowmode in a channel (0 = off).
const { SlashCommandBuilder, ChannelType, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { requireAdmin } = require('../utils/permissions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('slowmode')
    .setDescription('Admin: set slowmode in a channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addIntegerOption((o) =>
      o.setName('seconds').setDescription('Seconds between two messages (0 = off, max 21600)').setRequired(true)
        .setMinValue(0).setMaxValue(21600)
    )
    .addChannelOption((o) =>
      o.setName('channel').setDescription('Which channel (default: this one)').addChannelTypes(ChannelType.GuildText)
    ),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;

    const seconds = interaction.options.getInteger('seconds');
    const channel = interaction.options.getChannel('channel') || interaction.channel;

    try {
      await channel.setRateLimitPerUser(seconds, `Slowmode by ${interaction.user.username}`);
    } catch {
      return interaction.reply({ content: '❌ The bot needs the "Manage Channel" permission in this channel.', flags: MessageFlags.Ephemeral });
    }
    await interaction.reply({ content: seconds === 0 ? `✅ Slowmode in ${channel} was turned off.` : `🐢 Slowmode of **${seconds}s** was set in ${channel}.` });
  },
};
