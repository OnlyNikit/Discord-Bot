// ============================================================
// /leaderboard - Multiple categories, har row mein saari comparison stats:
//   Lv (level) • ⭐ total XP • ⚡ is period ka XP • 🔥 streak • 📅 active days • 🧠 quiz points
// Hours kisi bhi ranking mein use NAHI hote (verified nahi hote).
// Barabari (tie) hone par same rank dikhta hai.
// ============================================================
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const User = require('../models/User');
const CheckIn = require('../models/CheckIn');
const XPLog = require('../models/XPLog');
const { getDateKey, getWeekKeys, getMonthPrefix } = require('../utils/dates');
const { getActiveStreak } = require('../utils/streak');
const { getLevelInfo } = require('../utils/levels');

const MEDALS = ['🥇', '🥈', '🥉'];

// primary = main ranking basis, secondary = barabari hone par tie-break
const CATEGORIES = {
  xp:          { title: 'OVERALL XP',           window: null,    primary: 'totalXp',    secondary: 'days' },
  weekly:      { title: 'WEEKLY (Active Days)', window: 'week',  primary: 'days',       secondary: 'windowXp' },
  weekly_xp:   { title: 'WEEKLY XP',            window: 'week',  primary: 'windowXp',   secondary: 'days' },
  monthly:     { title: 'MONTHLY (Active Days)',window: 'month', primary: 'days',       secondary: 'windowXp' },
  daily:       { title: 'TODAY',                window: 'day',   primary: 'windowXp',   secondary: 'totalXp' },
  consistency: { title: 'CONSISTENCY (Total Active Days)', window: null, primary: 'days', secondary: 'totalXp' },
  streak:      { title: 'CURRENT STREAK',       window: null,    primary: 'streak',     secondary: 'totalXp' },
  quiz:        { title: 'QUIZ POINTS',          window: null,    primary: 'quizPoints', secondary: 'totalXp' },
};

function buildFilter(window) {
  if (window === 'day') return { dateKey: getDateKey() };
  if (window === 'week') return { dateKey: { $in: getWeekKeys() } };
  if (window === 'month') return { dateKey: { $regex: '^' + getMonthPrefix() } };
  return null;
}

async function loadRows(cat) {
  const filter = buildFilter(cat.window);
  const users = await User.find({}).lean();

  let checkInMap = new Map();
  let xpMap = new Map();
  if (filter) {
    const ci = await CheckIn.aggregate([{ $match: filter }, { $group: { _id: '$discordId', days: { $sum: 1 } } }]);
    const xl = await XPLog.aggregate([{ $match: filter }, { $group: { _id: '$discordId', xp: { $sum: '$amount' } } }]);
    checkInMap = new Map(ci.map((r) => [r._id, r.days]));
    xpMap = new Map(xl.map((r) => [r._id, r.xp]));
  }

  return users.map((u) => {
    const totalXp = u.xp || 0;
    return {
      id: u.discordId,
      level: getLevelInfo(totalXp).level,
      totalXp,
      streak: getActiveStreak(u),
      days: filter ? checkInMap.get(u.discordId) || 0 : u.totalCheckIns || 0,
      windowXp: filter ? xpMap.get(u.discordId) || 0 : totalXp,
      quizPoints: u.quizPoints || 0,
    };
  });
}

// Row ka text: jo stat ranking ka basis hai wo bold
function rowText(r, cat) {
  const seg = (key, text) => (cat.primary === key ? `**${text}**` : text);
  const parts = [`Lv ${r.level}`, seg('totalXp', `⭐ ${r.totalXp}`)];
  if (cat.window) parts.push(seg('windowXp', `⚡ +${r.windowXp}`));
  parts.push(seg('streak', `🔥 ${r.streak}d`), seg('days', `📅 ${r.days}d`), seg('quizPoints', `🧠 ${r.quizPoints}`));
  return parts.join(' • ');
}

// "Aapke aage wale se kitna farak hai" ka text
function compareText(me, other, mode) {
  const stats = [['totalXp', '⭐ XP'], ['streak', '🔥 streak'], ['days', '📅 days'], ['quizPoints', '🧠 quiz']];
  const diffs = stats
    .map(([k, label]) => ({ label, d: mode === 'above' ? other[k] - me[k] : me[k] - other[k] }))
    .filter((x) => x.d !== 0)
    .map((x) => `${x.label} ${x.d > 0 ? '+' : ''}${x.d}`);
  return diffs.length ? diffs.join(' • ') : 'Har stat barabar hai!';
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('Ranking dekho')
    .addStringOption((o) =>
      o.setName('category').setDescription('Kaun si leaderboard? (default: Weekly)')
        .addChoices(
          { name: 'Overall XP', value: 'xp' },
          { name: 'Weekly (active days)', value: 'weekly' },
          { name: 'Weekly XP', value: 'weekly_xp' },
          { name: 'Monthly (active days)', value: 'monthly' },
          { name: 'Daily (today)', value: 'daily' },
          { name: 'Consistency (total active days)', value: 'consistency' },
          { name: 'Current Streak', value: 'streak' },
          { name: 'Quiz Points', value: 'quiz' }
        )
    ),

  async execute(interaction) {
    await interaction.deferReply();

    const key = interaction.options.getString('category') || 'weekly';
    const cat = CATEGORIES[key];

    let rows = await loadRows(cat);

    // Sirf wahi dikhao jinke paas is category mein kuch hai
    rows = rows.filter((r) => r[cat.primary] > 0 || (cat.window && (r.days > 0 || r.windowXp > 0)));
    if (rows.length === 0) {
      return interaction.editReply('Abhi is leaderboard mein koi nahi hai. Pehle `/checkin` karo! 🚀');
    }

    // Sort: primary, phir secondary
    rows.sort((a, b) => b[cat.primary] - a[cat.primary] || b[cat.secondary] - a[cat.secondary]);

    // Rank: tie (primary aur secondary dono barabar) ho toh same rank
    rows.forEach((r, i) => {
      const prev = rows[i - 1];
      const tie = prev && prev[cat.primary] === r[cat.primary] && prev[cat.secondary] === r[cat.secondary];
      r.rank = tie ? prev.rank : i + 1;
    });

    const lines = rows.slice(0, 10).map((r) => {
      const badge = MEDALS[r.rank - 1] || `**#${r.rank}**`;
      return `${badge} <@${r.id}>\n┗ ${rowText(r, cat)}`;
    });

    const legend = '`Lv`=Level  ⭐=Total XP  ⚡=Is period ka XP  🔥=Streak  📅=Active days  🧠=Quiz points';

    const embed = new EmbedBuilder()
      .setTitle(`🏆 ${cat.title} LEADERBOARD`)
      .setColor(0xf1c40f)
      .setDescription(legend + '\n\n' + lines.join('\n'));

    // Tumhara rank + comparison
    const me = rows.find((r) => r.id === interaction.user.id);
    if (!me) {
      embed.setFooter({ text: 'Aap abhi is leaderboard mein nahi ho. /checkin karke shuru karo!' });
    } else {
      embed.setFooter({ text: `Your Rank: #${me.rank} • Total ${rows.length} members` });
      const above = rows.filter((r) => r.rank < me.rank).pop();
      if (above) {
        embed.addFields({
          name: '📊 Aapke aage wale se farak',
          value: `<@${above.id}> (#${above.rank}) aapse aage hai:\n${compareText(me, above, 'above')}`,
        });
      } else {
        const below = rows.find((r) => r.rank > me.rank);
        embed.addFields({
          name: '👑 Aap #1 par ho!',
          value: below
            ? `<@${below.id}> peeche hai. Aapki lead:\n${compareText(me, below, 'below')}`
            : 'Abhi sirf aap hi ho. Doosron ko bulao! 😄',
        });
      }
    }

    await interaction.editReply({ embeds: [embed] });
  },
};
