// /rank - Tumhara XP, level, next level tak progress.
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const User = require('../models/User');
const XPLog = require('../models/XPLog');
const { getOrCreateUser } = require('../utils/userHelper');
const { getWeekKeys } = require('../utils/dates');
const { getLevelInfo, progressBar } = require('../utils/levels');

module.exports = {
  data: new SlashCommandBuilder().setName('rank').setDescription('Apna XP aur level dekho'),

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
    const breakdown = weekXp.length ? weekXp.map((r) => `${r._id}: ${r.total}`).join(' • ') : 'Is hafte abhi XP nahi mila';

    const embed = new EmbedBuilder()
      .setTitle(`🎖️ ${interaction.user.username} – Level ${info.level}`)
      .setColor(0x1abc9c)
      .setDescription(`${progressBar(info.into, info.needed)}  **${info.into}/${info.needed}** XP agle level tak`)
      .addFields(
        { name: '⭐ Total XP', value: `${xp}`, inline: true },
        { name: '🌍 XP Rank', value: `#${position}`, inline: true },
        { name: '🧠 Quiz Points', value: `${user.quizPoints || 0}`, inline: true },
        { name: `⚡ Is hafte ka XP: ${weekTotal}`, value: breakdown }
      );

    await interaction.reply({ embeds: [embed] });
  },
};
