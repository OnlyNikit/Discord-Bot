// ============================================================
// /stats - Weekly progress, pichle hafte se comparison, XP, track-wise reported hours.
// ============================================================
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const CheckIn = require('../models/CheckIn');
const XPLog = require('../models/XPLog');
const { getWeekKeys, getMonthPrefix } = require('../utils/dates');

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const sumHours = (list) => list.reduce((total, c) => total + c.hours, 0);

async function xpInDays(discordId, keys) {
  const res = await XPLog.aggregate([
    { $match: { discordId, dateKey: { $in: keys } } },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  return res.length ? res[0].total : 0;
}

module.exports = {
  data: new SlashCommandBuilder().setName('stats').setDescription('Apni learning analytics dekho'),

  async execute(interaction) {
    await interaction.deferReply();
    const id = interaction.user.id;

    const thisWeekKeys = getWeekKeys(0);
    const lastWeekKeys = getWeekKeys(1);

    const weekCheckIns = await CheckIn.find({ discordId: id, dateKey: { $in: [...thisWeekKeys, ...lastWeekKeys] } });
    const thisWeek = weekCheckIns.filter((c) => thisWeekKeys.includes(c.dateKey));
    const lastWeek = weekCheckIns.filter((c) => lastWeekKeys.includes(c.dateKey));

    const doneDays = new Set(thisWeek.map((c) => c.dateKey));
    const dayLines = thisWeekKeys.map((key, i) => `${DAY_NAMES[i].padEnd(10)} ${doneDays.has(key) ? '✅' : '❌'}`);

    const monthDays = await CheckIn.countDocuments({ discordId: id, dateKey: { $regex: '^' + getMonthPrefix() } });

    const byTrack = await CheckIn.aggregate([
      { $match: { discordId: id } },
      { $group: { _id: '$track', hours: { $sum: '$hours' }, days: { $sum: 1 } } },
      { $sort: { days: -1 } },
    ]);
    const trackText = byTrack.length
      ? byTrack.map((t) => `${t._id}: ${t.days} days (${t.hours} reported hrs)`).join('\n')
      : 'Abhi data nahi';

    const xpThis = await xpInDays(id, thisWeekKeys);
    const xpLast = await xpInDays(id, lastWeekKeys);
    const dayDiff = thisWeek.length - lastWeek.length;
    const xpDiff = xpThis - xpLast;
    const sign = (n) => (n >= 0 ? '+' : '') + n;
    const compare =
      `Active days: ${lastWeek.length} → ${thisWeek.length} (${sign(dayDiff)})\n` +
      `XP: ${xpLast} → ${xpThis} (${sign(xpDiff)})\n` +
      `Reported hours: ${sumHours(lastWeek)} → ${sumHours(thisWeek)}`;

    const embed = new EmbedBuilder()
      .setTitle('📊 YOUR WEEKLY PROGRESS')
      .setColor(0x9b59b6)
      .setDescription('```\n' + dayLines.join('\n') + '\n```')
      .addFields(
        { name: 'Active Days', value: `${thisWeek.length}/7`, inline: true },
        { name: 'XP This Week', value: `${xpThis}`, inline: true },
        { name: 'This Month', value: `${monthDays} active days`, inline: true },
        { name: '📈 Vs Last Week', value: compare },
        { name: '🎯 Track-wise Progress', value: trackText }
      );

    await interaction.editReply({ embeds: [embed] });
  },
};
