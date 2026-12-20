// /profile - A student's learning dashboard (your own or someone else's).
const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const User = require('../models/User');
const CheckIn = require('../models/CheckIn');
const BADGES = require('../data/badges');
const { getWeekKeys } = require('../utils/dates');
const { getActiveStreak } = require('../utils/streak');
const { getLevelInfo } = require('../utils/levels');
const { getLcStreak, lcSolved } = require('../utils/lcStats');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('profile')
    .setDescription('See a student profile')
    .addUserOption((o) => o.setName('user').setDescription("See someone else's profile (optional)")),

  async execute(interaction) {
    const target = interaction.options.getUser('user') || interaction.user;
    const user = await User.findOne({ discordId: target.id });

    if (!user) {
      return interaction.reply({ content: '❌ There is no data for this member yet.', flags: MessageFlags.Ephemeral });
    }

    const weeklyDays = await CheckIn.countDocuments({ discordId: target.id, dateKey: { $in: getWeekKeys() } });
    const info = getLevelInfo(user.xp);
    const lcCount = lcSolved(user);
    const lcStreak = lcCount ? await getLcStreak(target.id) : 0;

    const joined = user.joinedAt.toLocaleDateString('en-GB', {
      day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
    });

    const badgeText = user.badges.length
      ? user.badges.map((id) => BADGES.find((b) => b.id === id)).filter(Boolean).map((b) => `${b.emoji} ${b.name}`).join(' • ')
      : 'None yet';

    const embed = new EmbedBuilder()
      .setTitle('👤 STUDENT PROFILE')
      .setColor(0x3498db)
      .setThumbnail(target.displayAvatarURL())
      .addFields(
        { name: 'Name', value: target.username, inline: true },
        { name: 'Track', value: user.track, inline: true },
        { name: 'Joined', value: joined, inline: true },
        { name: '🎖️ Level', value: `${info.level}`, inline: true },
        { name: '⭐ Total XP', value: `${user.xp}`, inline: true },
        { name: '🧠 Quiz Points', value: `${user.quizPoints}`, inline: true },
        { name: '🔥 Current Streak', value: `${getActiveStreak(user)} Days`, inline: true },
        { name: '🏆 Longest Streak', value: `${user.longestStreak} Days`, inline: true },
        { name: '📈 Weekly Activity', value: `${weeklyDays}/7 Days`, inline: true },
        { name: '📚 Total Check-ins', value: `${user.totalCheckIns}`, inline: true },
        { name: '⏱️ Reported Hours', value: `${user.totalHours}`, inline: true },
        { name: '💻 LeetCode', value: user.lcUsername || lcCount
          ? `${lcCount} solved (🟢${user.lcEasy || 0} 🟡${user.lcMedium || 0} 🔴${user.lcHard || 0}) • ⚡ ${user.lcPoints || 0} XP • 🔥 ${lcStreak}d`
          : 'Not linked (/leetcode link)', inline: false },
        { name: '🏅 Badges', value: badgeText }
      )
      .setFooter({ text: 'Reported Hours are typed in by members and are not verified.' });

    await interaction.reply({ embeds: [embed] });
  },
};
