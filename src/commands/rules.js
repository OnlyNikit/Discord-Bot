// /rules - The server rules (they come from config.js).
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { rules } = require('../config');

module.exports = {
  data: new SlashCommandBuilder().setName('rules').setDescription('See the server rules'),

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('📜 Server Rules')
      .setColor(0xf1c40f)
      .setDescription(rules.map((r, i) => `**${i + 1}.** ${r}`).join('\n'));
    await interaction.reply({ embeds: [embed] });
  },
};
