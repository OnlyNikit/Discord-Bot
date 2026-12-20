// /announce - Admin: send a nice announcement to a channel.
const { SlashCommandBuilder, EmbedBuilder, ChannelType, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { requireAdmin } = require('../utils/permissions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('announce')
    .setDescription('Admin: send an announcement')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption((o) => o.setName('message').setDescription('The announcement text').setRequired(true).setMaxLength(1800))
    .addStringOption((o) => o.setName('title').setDescription('Title (optional)').setMaxLength(100))
    .addChannelOption((o) =>
      o.setName('channel').setDescription('Which channel (default: this channel)')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
    )
    .addStringOption((o) =>
      o.setName('ping').setDescription('Who to ping')
        .addChoices({ name: '@everyone', value: 'everyone' }, { name: '@here', value: 'here' })
    ),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;

    const channel = interaction.options.getChannel('channel') || interaction.channel;
    const ping = interaction.options.getString('ping');

    const embed = new EmbedBuilder()
      .setColor(0xf1c40f)
      .setTitle(`📢 ${interaction.options.getString('title') || 'Announcement'}`)
      .setDescription(interaction.options.getString('message'))
      .setFooter({ text: `By ${interaction.user.username}` })
      .setTimestamp();

    try {
      await channel.send({
        content: ping ? `@${ping}` : undefined,
        embeds: [embed],
        // Ping only when the admin chose to
        allowedMentions: ping ? { parse: ['everyone'] } : { parse: [] },
      });
    } catch (err) {
      return interaction.reply({ content: `❌ Could not send it: the bot needs the Send Messages permission in ${channel}.`, flags: MessageFlags.Ephemeral });
    }
    await interaction.reply({ content: `✅ The announcement was sent to ${channel}.`, flags: MessageFlags.Ephemeral });
  },
};
