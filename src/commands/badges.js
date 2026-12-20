// /badges - The badges you have earned and the ones still locked.
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const BADGES = require('../data/badges');
const { getOrCreateUser } = require('../utils/userHelper');

module.exports = {
  data: new SlashCommandBuilder().setName('badges').setDescription('See your badges'),

  async execute(interaction) {
    const user = await getOrCreateUser(interaction.user);
    const has = new Set(user.badges || []);

    const earned = BADGES.filter((b) => has.has(b.id)).map((b) => `${b.emoji} **${b.name}** – ${b.description}`);
    const locked = BADGES.filter((b) => !has.has(b.id)).map((b) => `🔒 ${b.name} – ${b.description}`);

    const embed = new EmbedBuilder()
      .setTitle(`🏅 Badges (${earned.length}/${BADGES.length})`)
      .setColor(0xe91e63)
      .addFields(
        { name: 'Earned', value: earned.join('\n') || 'None yet. Start with /checkin!' },
        { name: 'Locked', value: locked.join('\n') || 'You have all the badges! 🎉' }
      );

    await interaction.reply({ embeds: [embed] });
  },
};
