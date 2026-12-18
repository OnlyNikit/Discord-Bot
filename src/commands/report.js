// /report - Koi bhi member kisi problem ya member ko mods ke paas report kar sakta hai.
const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const Report = require('../models/Report');
const { sendModLog } = require('../utils/modLog');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('report')
    .setDescription('Koi problem ya member report karo (sirf mods dekhenge)')
    .addStringOption((o) => o.setName('reason').setDescription('Kya problem hai?').setRequired(true).setMinLength(10).setMaxLength(500))
    .addUserOption((o) => o.setName('user').setDescription('Kis member ke baare mein (optional)')),

  async execute(interaction) {
    const target = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason');

    if (target && (target.bot || target.id === interaction.user.id)) {
      return interaction.reply({ content: '❌ Khud ko ya bot ko report nahi kar sakte.', flags: MessageFlags.Ephemeral });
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

    await interaction.reply({ content: `✅ Report **#${reportNo}** mods ko bhej diya gaya. Shukriya!`, flags: MessageFlags.Ephemeral });
  },
};
