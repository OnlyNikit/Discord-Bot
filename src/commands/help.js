// /help - Available commands ki list.
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder().setName('help').setDescription('Saari commands dekho'),

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('🤖 CodeMate Commands')
      .setColor(0x5865f2)
      .setDescription(
        [
          '`/checkin` – Aaj ka learning update do',
          '`/streak` – Apni streak dekho',
          '`/profile` – Student profile',
          '`/stats` – Learning analytics',
          '`/leaderboard` – Ranking dekho',
          '`/rules` – Server rules',
        ].join('\n')
      );
    await interaction.reply({ embeds: [embed] });
  },
};
