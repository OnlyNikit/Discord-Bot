// /rules - Server rules (config.js se aate hain).
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { rules } = require('../config');

module.exports = {
  data: new SlashCommandBuilder().setName('rules').setDescription('Server rules dekho'),

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('📜 Server Rules')
      .setColor(0xf1c40f)
      .setDescription(rules.map((r, i) => `**${i + 1}.** ${r}`).join('\n'));
    await interaction.reply({ embeds: [embed] });
  },
};
