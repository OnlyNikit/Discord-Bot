// /report - Any member can report a problem or a member to the mods.
const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const Report = require('../models/Report');
const { sendModLog } = require('../utils/modLog');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('report')
    .setDescription('Report a problem or a member (only mods will see it)')
    .addStringOption((o) => o.setName('reason').setDescription('What is the problem?').setRequired(true).setMinLength(10).setMaxLength(500))
    .addUserOption((o) => o.setName('user').setDescription('The member you are reporting (optional)')),

  async execute(interaction) {
    const target = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason');

    if (target && (target.bot || target.id === interaction.user.id)) {
      return interaction.reply({ content: '❌ You cannot report yourself or a bot.', flags: MessageFlags.Ephemeral });
    }

    const last = await Report.findOne().sort({ reportNo: -1 }).lean();
    const reportNo = (last ? last.reportNo : 0) + 1;

    await Report.create({ reportNo, reporterId: interaction.user.id, reportedId: target ? target.id : null, reason });

    await sendModLog(
      interaction.client,
      new EmbedBuilder()
        .setColor(0xe74c3c)
        .setTitle(`🚩 New Report #${reportNo}`)
        .setDescription(reason)
        .addFields(
          { name: 'Reporter', value: `<@${interaction.user.id}>`, inline: true },
          { name: 'Reported', value: target ? `<@${target.id}>` : '—', inline: true }
        )
    );

    await interaction.reply({ content: `✅ Report **#${reportNo}** was sent to the mods. Thank you!`, flags: MessageFlags.Ephemeral });
  },
};
