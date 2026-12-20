// /streak - Current streak, longest streak, total check-ins.
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getOrCreateUser } = require('../utils/userHelper');
const { getActiveStreak, describeLastCheckIn } = require('../utils/streak');

module.exports = {
  data: new SlashCommandBuilder().setName('streak').setDescription('See your learning streak'),

  async execute(interaction) {
    const user = await getOrCreateUser(interaction.user);

    const embed = new EmbedBuilder()
      .setTitle('🔥 YOUR LEARNING STATS')
      .setColor(0xe67e22)
      .addFields(
        { name: 'Current Streak', value: `${getActiveStreak(user)} Days`, inline: true },
        { name: 'Longest Streak', value: `${user.longestStreak} Days`, inline: true },
        { name: '\u200b', value: '\u200b', inline: true },
        { name: 'Total Check-ins', value: `${user.totalCheckIns}`, inline: true },
        { name: 'Reported Hours', value: `${user.totalHours} Hours`, inline: true },
        { name: 'Last Check-in', value: describeLastCheckIn(user.lastCheckInDate), inline: true }
      )
      .setFooter({ text: 'Reported Hours are typed in by members and are not verified.' });

    await interaction.reply({ embeds: [embed] });
  },
};
