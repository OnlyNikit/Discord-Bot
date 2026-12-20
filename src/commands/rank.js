// /rank - Your XP, level and progress to the next level.
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const User = require('../models/User');
const XPLog = require('../models/XPLog');
const { getOrCreateUser } = require('../utils/userHelper');
const { getWeekKeys } = require('../utils/dates');
const { getActiveStreak } = require('../utils/streak');
const { getLevelInfo, progressBar } = require('../utils/levels');
const { getLcStreak, lcSolved } = require('../utils/lcStats');

module.exports = {
  data: new SlashCommandBuilder().setName('rank').setDescription('See your XP and level'),

  async execute(interaction) {
    const user = await getOrCreateUser(interaction.user);
    const xp = user.xp || 0;
    const info = getLevelInfo(xp);

    const position = (await User.countDocuments({ xp: { $gt: xp } })) + 1;
    const weekXp = await XPLog.aggregate([
      { $match: { discordId: user.discordId, dateKey: { $in: getWeekKeys() } } },
      { $group: { _id: '$source', total: { $sum: '$amount' } } },
    ]);
    const weekTotal = weekXp.reduce((s, r) => s + r.total, 0);
    const breakdown = weekXp.length ? weekXp.map((r) => `${r._id}: ${r.total}`).join(' • ') : 'No XP earned this week yet';

    const lcCount = lcSolved(user);
    const lcStreak = lcCount ? await getLcStreak(user.discordId) : 0;

    const embed = new EmbedBuilder()
      .setTitle(`🎖️ ${interaction.user.username} – Level ${info.level}`)
      .setColor(0x1abc9c)
      .setDescription(`${progressBar(info.into, info.needed)}  **${info.into}/${info.needed}** XP to the next level`)
      .addFields(
        { name: '⭐ Total XP', value: `${xp}`, inline: true },
        { name: '🌍 XP Rank', value: `#${position}`, inline: true },
        { name: '🧠 Quiz Points', value: `${user.quizPoints || 0}`, inline: true },
        { name: '🔥 Check-in Streak', value: `${getActiveStreak(user)} day(s)`, inline: true },
        { name: '💻 LeetCode', value: `${lcCount} solved • ${user.lcPoints || 0} XP • ${lcStreak}d streak`, inline: true },
        { name: '\u200b', value: '\u200b', inline: true },
        { name: `⚡ XP this week: ${weekTotal}`, value: breakdown }
      );

    await interaction.reply({ embeds: [embed] });
  },
};
