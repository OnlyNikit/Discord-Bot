// /mute - Admin: put a member in timeout (mute) for a while.
const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { moderation } = require('../config');
const { requireAdmin } = require('../utils/permissions');
const { sendModLog } = require('../utils/modLog');
const { EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('mute')
    .setDescription('Admin: put a member in timeout')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('user').setDescription('Who to mute').setRequired(true))
    .addIntegerOption((o) =>
      o.setName('minutes').setDescription('How many minutes (max 40320 = 28 days)').setRequired(true)
        .setMinValue(1).setMaxValue(moderation.maxMuteMinutes)
    )
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setMaxLength(300)),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;

    const user = interaction.options.getUser('user');
    const minutes = interaction.options.getInteger('minutes');
    const reason = interaction.options.getString('reason') || 'No reason given';

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (!member) return interaction.reply({ content: '❌ This member was not found in the server.', flags: MessageFlags.Ephemeral });
    if (user.bot || user.id === interaction.user.id) {
      return interaction.reply({ content: '❌ You cannot mute yourself or a bot.', flags: MessageFlags.Ephemeral });
    }
    if (!member.moderatable) {
      return interaction.reply({
        content: "❌ I cannot mute this member. Put the bot's role ABOVE this member's role and give the bot the \"Timeout Members\" permission.",
        flags: MessageFlags.Ephemeral,
      });
    }

    await member.timeout(minutes * 60 * 1000, `${reason} (by ${interaction.user.username})`);

    const embed = new EmbedBuilder()
      .setColor(0xe67e22)
      .setTitle('🔇 Member Muted')
      .addFields(
        { name: 'Member', value: `<@${user.id}>`, inline: true },
        { name: 'Duration', value: `${minutes} min`, inline: true },
        { name: 'Moderator', value: `<@${interaction.user.id}>`, inline: true },
        { name: 'Reason', value: reason }
      );
    await sendModLog(interaction.client, embed);
    await interaction.reply({ embeds: [embed] });
  },
};
