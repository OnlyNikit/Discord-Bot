// ============================================================
// /checkin  -  THE CORE FEATURE. Your daily learning update.
// Flow: validate -> duplicate check -> save -> streak -> XP -> challenges -> badges -> confirm
// ============================================================
const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const config = require('../config');
const CheckIn = require('../models/CheckIn');
const { getOrCreateUser } = require('../utils/userHelper');
const { getDateKey } = require('../utils/dates');
const { calculateNewStreak } = require('../utils/streak');
const { getLevelInfo } = require('../utils/levels');
const { awardXP } = require('../services/xpService');
const { checkBadges } = require('../services/badgeService');
const { applyCheckInToChallenges } = require('../services/challengeService');

const already = (interaction) =>
  interaction.reply({
    content: '✅ You have already checked in today. See you tomorrow! (Only one check-in counts per day)',
    flags: MessageFlags.Ephemeral,
  });

module.exports = {
  data: new SlashCommandBuilder()
    .setName('checkin')
    .setDescription("Submit today's learning update")
    .addStringOption((o) =>
      o.setName('track').setDescription('Learning track').setRequired(true)
        .addChoices(...config.tracks.map((t) => ({ name: t, value: t })))
    )
    .addStringOption((o) =>
      o.setName('topic').setDescription('Topic (e.g. React Hooks)').setRequired(true).setMaxLength(100)
    )
    .addNumberOption((o) =>
      o.setName('hours').setDescription('Hours you studied (e.g. 2 or 1.5)').setRequired(true)
        .setMinValue(0.5).setMaxValue(16)
    )
    .addStringOption((o) =>
      o.setName('learned').setDescription('What did you learn today?').setRequired(true)
        .setMinLength(15).setMaxLength(500)
    )
    .addStringOption((o) =>
      o.setName('proof').setDescription('Optional: GitHub / LeetCode link (gives bonus XP)')
    ),

  async execute(interaction) {
    const track = interaction.options.getString('track');
    const topic = interaction.options.getString('topic');
    const hours = interaction.options.getNumber('hours');
    const learned = interaction.options.getString('learned');
    const proof = interaction.options.getString('proof');

    if (proof && !/^https?:\/\//i.test(proof)) {
      return interaction.reply({
        content: '❌ The proof must be a valid link (starting with http:// or https://).',
        flags: MessageFlags.Ephemeral,
      });
    }

    const id = interaction.user.id;
    const todayKey = getDateKey();

    if (await CheckIn.findOne({ discordId: id, dateKey: todayKey })) return already(interaction);

    const user = await getOrCreateUser(interaction.user);

    // 1) Save the check-in (the unique index stops a double check-in at the database level)
    try {
      await CheckIn.create({ discordId: id, dateKey: todayKey, track, topic, hours, learned, proof });
    } catch (err) {
      if (err.code === 11000) return already(interaction);
      throw err;
    }

    // 2) Streak and stats
    const newStreak = calculateNewStreak(user, todayKey);
    user.currentStreak = newStreak;
    user.longestStreak = Math.max(user.longestStreak, newStreak);
    user.totalCheckIns += 1;
    user.totalHours += hours;
    user.lastCheckInDate = todayKey;
    user.track = track;
    user.username = interaction.user.username;
    await user.save();

    // 3) Challenge progress
    const { progress, completed } = await applyCheckInToChallenges(id, track, todayKey);

    // 4) XP (hours never give XP)
    const items = [{ amount: config.xp.checkIn, reason: 'Daily check-in', source: 'checkin' }];
    if (proof) items.push({ amount: config.xp.proofBonus, reason: 'Check-in with proof', source: 'checkin' });
    if (newStreak % config.xp.streakEvery === 0) {
      items.push({ amount: config.xp.streakMilestone, reason: `${newStreak}-day streak bonus`, source: 'streak' });
    }
    for (const c of completed) {
      items.push({ amount: config.xp.challengeComplete, reason: `Challenge complete: ${c.name}`, source: 'challenge', ref: String(c._id) });
    }
    const reward = await awardXP(id, items, todayKey);

    // 5) Badges
    const newBadges = await checkBadges(id);

    // 6) Reply
    const info = getLevelInfo(reward.xp);
    const lines = [`${interaction.user} learned today: **${topic}**`];
    for (const p of progress) {
      const done = completed.some((c) => String(c._id) === String(p.challenge._id));
      lines.push(done
        ? `🎉 Challenge complete: **${p.challenge.name}** (+${config.xp.challengeComplete} XP)`
        : `🏁 ${p.challenge.name}: ${p.count}/${p.challenge.targetDays}`);
    }
    if (reward.leveledUp) lines.push(`🆙 **Level Up!** You are now Level ${reward.level}.`);
    for (const b of newBadges) lines.push(`${b.emoji} New badge: **${b.name}** – ${b.description}`);

    const embed = new EmbedBuilder()
      .setTitle('✅ Check-in Saved!')
      .setColor(0x2ecc71)
      .setDescription(lines.join('\n'))
      .addFields(
        { name: '📚 Track', value: track, inline: true },
        { name: '⏱️ Reported Hours', value: `${hours} hrs`, inline: true },
        { name: '🔥 Streak', value: `${newStreak} day(s)`, inline: true },
        { name: '⭐ XP Earned', value: `+${reward.total} XP`, inline: true },
        { name: '🎖️ Level', value: `${info.level} (${reward.xp} XP)`, inline: true },
        { name: '\u200b', value: '\u200b', inline: true },
        { name: '📝 What I Learned', value: learned }
      );
    if (proof) embed.addFields({ name: '🔗 Proof', value: proof });

    await interaction.reply({ embeds: [embed] });
  },
};
