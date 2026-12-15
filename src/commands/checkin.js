// ============================================================
// /checkin  -  CORE FEATURE. Roz ka learning update.
// Flow: validate -> duplicate check -> save -> streak update -> confirm
// ============================================================
const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { tracks } = require('../config');
const CheckIn = require('../models/CheckIn');
const { getOrCreateUser } = require('../utils/userHelper');
const { getDateKey } = require('../utils/dates');
const { calculateNewStreak } = require('../utils/streak');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('checkin')
    .setDescription('Aaj ka learning update submit karo')
    .addStringOption((o) =>
      o.setName('track').setDescription('Learning track').setRequired(true)
        .addChoices(...tracks.map((t) => ({ name: t, value: t })))
    )
    .addStringOption((o) =>
      o.setName('topic').setDescription('Topic (e.g. React Hooks)').setRequired(true).setMaxLength(100)
    )
    .addNumberOption((o) =>
      o.setName('hours').setDescription('Kitne ghante padha (e.g. 2 ya 1.5)').setRequired(true)
        .setMinValue(0.5).setMaxValue(16)
    )
    .addStringOption((o) =>
      o.setName('learned').setDescription('Aaj kya seekha?').setRequired(true)
        .setMinLength(15).setMaxLength(500) // chhota message = meaningful update nahi
    )
    .addStringOption((o) =>
      o.setName('proof').setDescription('Optional: GitHub / LeetCode link')
    ),

  async execute(interaction) {
    const track = interaction.options.getString('track');
    const topic = interaction.options.getString('topic');
    const hours = interaction.options.getNumber('hours');
    const learned = interaction.options.getString('learned');
    const proof = interaction.options.getString('proof');

    // Proof diya hai toh wo link hona chahiye
    if (proof && !/^https?:\/\//i.test(proof)) {
      return interaction.reply({
        content: '❌ Proof ek valid link hona chahiye (http:// ya https:// se shuru).',
        flags: MessageFlags.Ephemeral,
      });
    }

    const todayKey = getDateKey();

    // Duplicate check: aaj ka check-in pehle se hai?
    const already = await CheckIn.findOne({ discordId: interaction.user.id, dateKey: todayKey });
    if (already) {
      return interaction.reply({
        content: '✅ Aaj ka check-in ho chuka hai. Kal phir milte hain! (Ek din mein ek hi check-in count hota hai)',
        flags: MessageFlags.Ephemeral,
      });
    }

    const user = await getOrCreateUser(interaction.user);

    // 1) Check-in record save
    await CheckIn.create({
      discordId: interaction.user.id,
      dateKey: todayKey,
      track, topic, hours, learned, proof,
    });

    // 2) User stats update
    const newStreak = calculateNewStreak(user, todayKey);
    user.currentStreak = newStreak;
    user.longestStreak = Math.max(user.longestStreak, newStreak);
    user.totalCheckIns += 1;
    user.totalHours += hours;
    user.lastCheckInDate = todayKey;
    user.track = track;
    user.username = interaction.user.username;
    await user.save();

    // 3) Confirmation
    const embed = new EmbedBuilder()
      .setTitle('✅ Check-in Saved!')
      .setColor(0x2ecc71)
      .setDescription(`${interaction.user} ne aaj seekha: **${topic}**`)
      .addFields(
        { name: '📚 Track', value: track, inline: true },
        { name: '⏱️ Duration', value: `${hours} hrs`, inline: true },
        { name: '🔥 Streak', value: `${newStreak} day(s)`, inline: true },
        { name: '📝 What I Learned', value: learned }
      );
    if (proof) embed.addFields({ name: '🔗 Proof', value: proof });

    // Milestone message
    if ([7, 30, 100].includes(newStreak)) {
      embed.setFooter({ text: `🎉 ${newStreak}-day streak milestone! Zabardast!` });
    }

    await interaction.reply({ embeds: [embed] });
  },
};
