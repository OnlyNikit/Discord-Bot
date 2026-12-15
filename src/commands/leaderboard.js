// ============================================================
// /leaderboard - 5 categories. Primary ranking = CONSISTENCY (active days),
// hours sirf tie-break ke liye, taaki fake hours se koi jeet na sake.
// ============================================================
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const CheckIn = require('../models/CheckIn');
const { getDateKey, getWeekKeys, getMonthPrefix } = require('../utils/dates');

const MEDALS = ['🥇', '🥈', '🥉'];

// Category ke hisaab se kaun se check-ins ginne hain (filter)
function buildFilter(category) {
  if (category === 'daily') return { dateKey: getDateKey() };
  if (category === 'weekly') return { dateKey: { $in: getWeekKeys() } };
  if (category === 'monthly') return { dateKey: { $regex: '^' + getMonthPrefix() } };
  return {}; // consistency & hours = poori history
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('Ranking dekho')
    .addStringOption((o) =>
      o.setName('category').setDescription('Kaun si leaderboard?')
        .addChoices(
          { name: 'Daily', value: 'daily' },
          { name: 'Weekly', value: 'weekly' },
          { name: 'Monthly', value: 'monthly' },
          { name: 'Consistency (total active days)', value: 'consistency' },
          { name: 'Learning Hours', value: 'hours' }
        )
    ),

  async execute(interaction) {
    await interaction.deferReply(); // DB query mein time lag sakta hai

    const category = interaction.options.getString('category') || 'weekly';

    // Har user ke liye: kitne din (days) aur kitne ghante (hours)
    const sortRule =
      category === 'hours' ? { hours: -1, days: -1 }
      : category === 'daily' ? { firstAt: 1 }       // aaj jisne pehle kiya wo upar
      : { days: -1, hours: -1 };                    // zyada din = upar, barabari pe hours

    const rows = await CheckIn.aggregate([
      { $match: buildFilter(category) },
      { $group: { _id: '$discordId', days: { $sum: 1 }, hours: { $sum: '$hours' }, firstAt: { $min: '$createdAt' } } },
      { $sort: sortRule },
    ]);

    if (rows.length === 0) {
      return interaction.editReply('Abhi is leaderboard mein koi nahi hai. Pehle `/checkin` karo! 🚀');
    }

    // Har row ko text mein badlo
    const valueText = (r) =>
      category === 'hours' ? `${r.hours} hrs`
      : category === 'daily' ? `${r.hours} hrs`
      : `${r.days} Days`;

    const top = rows.slice(0, 10).map((r, i) => `${MEDALS[i] || `**${i + 1}.**`} <@${r._id}> - ${valueText(r)}`);

    // "Your Rank" nikalo
    const myIndex = rows.findIndex((r) => r._id === interaction.user.id);
    const myRank = myIndex === -1 ? 'Abhi rank nahi (check-in karo!)' : `#${myIndex + 1}`;

    const embed = new EmbedBuilder()
      .setTitle(`🏆 ${category.toUpperCase()} LEADERBOARD`)
      .setColor(0xf1c40f)
      .setDescription(top.join('\n'))
      .setFooter({ text: `Your Rank: ${myRank}` });

    await interaction.editReply({ embeds: [embed] });
  },
};
