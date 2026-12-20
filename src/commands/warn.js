// /warn - Admin: warn a member (saved in the database + a DM + the mod log).
const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const Warning = require('../models/Warning');
const { requireAdmin } = require('../utils/permissions');
const { sendModLog } = require('../utils/modLog');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Admin: warn a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addUserOption((o) => o.setName('user').setDescription('Who to warn').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setRequired(true).setMaxLength(300)),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;

    const target = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason');
    if (target.bot || target.id === interaction.user.id) {
      return interaction.reply({ content: '❌ You cannot warn yourself or a bot.', flags: MessageFlags.Ephemeral });
    }

    await Warning.create({ discordId: target.id, moderatorId: interaction.user.id, reason });
    const count = await Warning.countDocuments({ discordId: target.id });

    // A DM (the member may have DMs closed, so the error is ignored)
    const dmOk = await target
      .send(`⚠️ You received a warning in **${interaction.guild.name}**.\nReason: ${reason}\nTotal warnings: ${count}`)
      .then(() => true)
      .catch(() => false);

    const embed = new EmbedBuilder()
      .setColor(0xf39c12)
      .setTitle('⚠️ Member Warned')
      .addFields(
        { name: 'Member', value: `<@${target.id}>`, inline: true },
        { name: 'Moderator', value: `<@${interaction.user.id}>`, inline: true },
        { name: 'Total Warnings', value: `${count}`, inline: true },
        { name: 'Reason', value: reason }
      )
      .setFooter({ text: dmOk ? 'A DM was sent to the member' : 'Could not send a DM (the member has DMs closed)' });
    if (count >= 3) embed.setDescription('🚨 There are 3 or more warnings now. Think about `/mute` or another action.');

    await sendModLog(interaction.client, embed);
    await interaction.reply({ embeds: [embed] });
  },
};
