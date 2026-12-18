// /slowmode - Admin: channel mein slowmode lagao (0 = band).
const { SlashCommandBuilder, ChannelType, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { requireAdmin } = require('../utils/permissions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('slowmode')
    .setDescription('Admin: channel mein slowmode lagao')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addIntegerOption((o) =>
      o.setName('seconds').setDescription('Do messages ke beech second (0 = band, max 21600)').setRequired(true)
        .setMinValue(0).setMaxValue(21600)
    )
    .addChannelOption((o) =>
      o.setName('channel').setDescription('Kaun sa channel (default: yahi)').addChannelTypes(ChannelType.GuildText)
    ),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;

    const seconds = interaction.options.getInteger('seconds');
    const channel = interaction.options.getChannel('channel') || interaction.channel;

    try {
      await channel.setRateLimitPerUser(seconds, `Slowmode by ${interaction.user.username}`);
    } catch {
      return interaction.reply({ content: '❌ Bot ko is channel mein "Manage Channel" permission chahiye.', flags: MessageFlags.Ephemeral });
    }
    await interaction.reply({ content: seconds === 0 ? `✅ ${channel} ka slowmode band kar diya.` : `🐢 ${channel} mein slowmode **${seconds}s** laga diya.` });
  },
};
