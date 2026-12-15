// ============================================================
// /stats - Weekly progress, pichle hafte se comparison,
// monthly progress aur track-wise hours.
// ============================================================
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const CheckIn = require('../models/CheckIn');
const { getWeekKeys, getMonthPrefix } = require('../utils/dates');

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const sumHours = (list) => list.reduce((total, c) => total + c.hours, 0);

module.exports = {
  data: new SlashCommandBuilder().setName('stats').setDescription('Apni learning analytics dekho'),

  async execute(interaction) {
    await interaction.deferReply();
    const id = interaction.user.id;

    const thisWeekKeys = getWeekKeys(0);
    const lastWeekKeys = getWeekKeys(1);

    // Dono hafton ke check-ins ek saath le aao
    const weekCheckIns = await CheckIn.find({ discordId: id, dateKey: { $in: [...thisWeekKeys, ...lastWeekKeys] } });
    const thisWeek = weekCheckIns.filter((c) => thisWeekKeys.includes(c.dateKey));
    const lastWeek = weekCheckIns.filter((c) => lastWeekKeys.includes(c.dateKey));

    // Mon-Sun ✅ / ❌ list
    const doneDays = new Set(thisWeek.map((c) => c.dateKey));
    const dayLines = thisWeekKeys.map((key, i) => `${DAY_NAMES[i].padEnd(10)} ${doneDays.has(key) ? '✅' : '❌'}`);

    // Is mahine ke active din
    const monthDays = await CheckIn.countDocuments({
      discordId: id,
      dateKey: { $regex: '^' + getMonthPrefix() },
    });

    // Track-wise total hours
    const byTrack = await CheckIn.aggregate([
      { $match: { discordId: id } },
      { $group: { _id: '$track', hours: { $sum: '$hours' } } },
      { $sort: { hours: -1 } },
    ]);
    const trackText = byTrack.length ? byTrack.map((t) => `${t._id}: ${t.hours} hrs`).join('\n') : 'Abhi data nahi';

    // Pichle hafte se comparison
    const dayDiff = thisWeek.length - lastWeek.length;
    const compare = `Active days: ${lastWeek.length} → ${thisWeek.length} (${dayDiff >= 0 ? '+' : ''}${dayDiff})\n` +
                    `Hours: ${sumHours(lastWeek)} → ${sumHours(thisWeek)}`;

    const embed = new EmbedBuilder()
      .setTitle('📊 YOUR WEEKLY PROGRESS')
      .setColor(0x9b59b6)
      .setDescription('```\n' + dayLines.join('\n') + '\n```')
      .addFields(
        { name: 'Active Days', value: `${thisWeek.length}/7`, inline: true },
        { name: 'Learning Hours', value: `${sumHours(thisWeek)}`, inline: true },
        { name: 'This Month', value: `${monthDays} active days`, inline: true },
        { name: '📈 Vs Last Week', value: compare },
        { name: '🎯 Track-wise Hours', value: trackText }
      );

    await interaction.editReply({ embeds: [embed] });
  },
};
