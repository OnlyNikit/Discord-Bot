// /announce - Admin: kisi channel mein sundar announcement bhejo.
const { SlashCommandBuilder, EmbedBuilder, ChannelType, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { requireAdmin } = require('../utils/permissions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('announce')
    .setDescription('Admin: announcement bhejo')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption((o) => o.setName('message').setDescription('Announcement ka text').setRequired(true).setMaxLength(1800))
    .addStringOption((o) => o.setName('title').setDescription('Title (optional)').setMaxLength(100))
    .addChannelOption((o) =>
      o.setName('channel').setDescription('Kaun se channel mein (default: yahi channel)')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
    )
    .addStringOption((o) =>
      o.setName('ping').setDescription('Kisko ping karna hai')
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
        // Sirf tabhi ping jab admin ne chuna ho
        allowedMentions: ping ? { parse: ['everyone'] } : { parse: [] },
      });
    } catch (err) {
      return interaction.reply({ content: `❌ Bhej nahi paya: bot ko ${channel} mein Send Messages permission chahiye.`, flags: MessageFlags.Ephemeral });
    }
    await interaction.reply({ content: `✅ Announcement ${channel} mein bhej di.`, flags: MessageFlags.Ephemeral });
  },
};
