// /help - Available commands ki list.
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder().setName('help').setDescription('Saari commands dekho'),

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('🤖 CodeMate Commands')
      .setColor(0x5865f2)
      .addFields(
        {
          name: '📚 Learning',
          value: [
            '`/checkin` – Daily learning update (XP milta hai)',
            '`/streak` – Streak dekho',
            '`/stats` – Weekly analytics',
            '`/profile` – Student profile',
          ].join('\n'),
        },
        {
          name: '⭐ XP & Ranking',
          value: [
            '`/rank` – XP aur level',
            '`/badges` – Badges',
            '`/leaderboard` – Ranking (8 categories)',
          ].join('\n'),
        },
        {
          name: '🎯 Goals, Challenges & Quiz',
          value: [
            '`/goal create|update|view` – Apne goals',
            '`/challenge list|join|progress` – Community challenges',
            '`/quiz start|stats` – Topic/domain quiz',
          ].join('\n'),
        },
        {
          name: '🛡️ Community',
          value: '`/rules` – Rules\n`/report` – Koi problem report karo',
        },
        {
          name: '🔧 Admin only',
          value:
            '`/announce` `/poll` `/warn` `/warnings` `/mute` `/unmute` `/slowmode` `/xp`\n' +
            '`/admin dashboard|reports|resolve` `/challengeadmin` `/quizadmin`',
        }
      );
    await interaction.reply({ embeds: [embed] });
  },
};
