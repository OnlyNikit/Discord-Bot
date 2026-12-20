// /poll - Admin: create a native Discord poll (2 to 5 options).
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { requireAdmin } = require('../utils/permissions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('poll')
    .setDescription('Admin: create a poll')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption((o) => o.setName('question').setDescription('The poll question').setRequired(true).setMaxLength(300))
    .addStringOption((o) => o.setName('option1').setDescription('Option 1').setRequired(true).setMaxLength(55))
    .addStringOption((o) => o.setName('option2').setDescription('Option 2').setRequired(true).setMaxLength(55))
    .addStringOption((o) => o.setName('option3').setDescription('Option 3').setMaxLength(55))
    .addStringOption((o) => o.setName('option4').setDescription('Option 4').setMaxLength(55))
    .addStringOption((o) => o.setName('option5').setDescription('Option 5').setMaxLength(55))
    .addIntegerOption((o) => o.setName('hours').setDescription('How many hours it runs (1-168, default 24)').setMinValue(1).setMaxValue(168))
    .addBooleanOption((o) => o.setName('multiple').setDescription('Can people choose more than one option?')),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;

    const answers = [1, 2, 3, 4, 5]
      .map((n) => interaction.options.getString(`option${n}`))
      .filter(Boolean)
      .map((text) => ({ text }));

    await interaction.reply({
      poll: {
        question: { text: interaction.options.getString('question') },
        answers,
        duration: interaction.options.getInteger('hours') || 24,
        allowMultiselect: interaction.options.getBoolean('multiple') || false,
      },
    });
  },
};
