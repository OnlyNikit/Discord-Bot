// /mute - Admin: member ko kuch der ke liye timeout (mute) karo.
const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { moderation } = require('../config');
const { requireAdmin } = require('../utils/permissions');
const { sendModLog } = require('../utils/modLog');
const { EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('mute')
    .setDescription('Admin: member ko timeout do')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('user').setDescription('Kise mute karna hai').setRequired(true))
    .addIntegerOption((o) =>
      o.setName('minutes').setDescription('Kitne minute (max 40320 = 28 din)').setRequired(true)
        .setMinValue(1).setMaxValue(moderation.maxMuteMinutes)
    )
    .addStringOption((o) => o.setName('reason').setDescription('Wajah').setMaxLength(300)),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;

    const user = interaction.options.getUser('user');
    const minutes = interaction.options.getInteger('minutes');
    const reason = interaction.options.getString('reason') || 'Reason nahi diya';

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (!member) return interaction.reply({ content: '❌ Ye member server mein nahi mila.', flags: MessageFlags.Ephemeral });
    if (user.bot || user.id === interaction.user.id) {
      return interaction.reply({ content: '❌ Khud ko ya bot ko mute nahi kar sakte.', flags: MessageFlags.Ephemeral });
    }
    if (!member.moderatable) {
      return interaction.reply({
        content: '❌ Main is member ko mute nahi kar sakta. Bot ke role ko is member ke role se UPAR rakho aur bot ko "Timeout Members" permission do.',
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
