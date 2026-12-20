// /help - The list of available commands.
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder().setName('help').setDescription('See all the commands'),

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('🤖 CodeMate Commands')
      .setColor(0x5865f2)
      .addFields(
        {
          name: '📚 Learning',
          value: [
            '`/checkin` – Daily learning update (earns XP)',
            '`/streak` – See your streak',
            '`/stats` – Weekly analytics',
            '`/profile` – Student profile',
          ].join('\n'),
        },
        {
          name: '⭐ XP & Ranking',
          value: [
            '`/rank` – XP and level',
            '`/badges` – Badges',
            '`/leaderboard` – Rankings (9 categories)',
          ].join('\n'),
        },
        {
          name: '🎯 Goals, Challenges & Quiz',
          value: [
            '`/goal create|update|view` – Your goals',
            '`/challenge list|join|progress` – Community challenges',
            '`/quiz start|stats` – Topic/domain quiz',
          ].join('\n'),
        },
        {
          name: '🧩 LeetCode',
          value: [
            '`/leetcode link` then `/leetcode verify` – Link your account (2 steps)',
            '`/leetcode sync` – Count solved problems and get XP (Easy 5 • Medium 10 • Hard 20)',
            '`/leetcode topics add|remove|view|clear` – Choose your topics',
            '`/leetcode difficulty` – Auto, Easy, Medium, Hard or Mix',
            '`/leetcode daily` – A new question every day, from your topics',
            '`/leetcode profile` • `/leetcode leaderboard` – Your LeetCode stats and rankings',
          ].join('\n'),
        },
        {
          name: '🛡️ Community',
          value: '`/rules` – Rules\n`/report` – Report a problem',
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
