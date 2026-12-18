// /profile - Student ka learning dashboard (khud ka ya kisi aur ka).
const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const User = require('../models/User');
const CheckIn = require('../models/CheckIn');
const BADGES = require('../data/badges');
const { getWeekKeys } = require('../utils/dates');
const { getActiveStreak } = require('../utils/streak');
const { getLevelInfo } = require('../utils/levels');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('profile')
    .setDescription('Student profile dekho')
    .addUserOption((o) => o.setName('user').setDescription('Kisi aur ka profile (optional)')),

  async execute(interaction) {
    const target = interaction.options.getUser('user') || interaction.user;
    const user = await User.findOne({ discordId: target.id });

    if (!user) {
      return interaction.reply({ content: '❌ Is member ka abhi koi data nahi hai.', flags: MessageFlags.Ephemeral });
    }

    const weeklyDays = await CheckIn.countDocuments({ discordId: target.id, dateKey: { $in: getWeekKeys() } });
    const info = getLevelInfo(user.xp);

    const joined = user.joinedAt.toLocaleDateString('en-GB', {
      day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
    });

    const badgeText = user.badges.length
      ? user.badges.map((id) => BADGES.find((b) => b.id === id)).filter(Boolean).map((b) => `${b.emoji} ${b.name}`).join(' • ')
      : 'Abhi koi nahi';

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
        { name: '\u200b', value: '\u200b', inline: true },
        { name: '🏅 Badges', value: badgeText }
      )
      .setFooter({ text: 'Reported Hours khud likhe hote hain, verified nahi.' });

    await interaction.reply({ embeds: [embed] });
  },
};
