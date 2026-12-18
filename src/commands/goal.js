// ============================================================
// /goal create | update | view  -  Personal goals.
// Rules (config.js mein badal sakte ho): max 3 active goals, min 7 din, min target 5,
// din mein ek hi update (max 3 progress), complete hone pe XP (ek baar).
// ============================================================
const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { isValidObjectId } = require('mongoose');
const config = require('../config');
const Goal = require('../models/Goal');
const { getOrCreateUser } = require('../utils/userHelper');
const { getDateKey, shiftDateKey } = require('../utils/dates');
const { progressBar } = require('../utils/levels');
const { awardXP } = require('../services/xpService');
const { checkBadges } = require('../services/badgeService');

const g = config.goals;
const ephemeral = MessageFlags.Ephemeral;

// Deadline nikal chuke goals ko "expired" mark karo
async function expireOld(discordId) {
  await Goal.updateMany({ discordId, status: 'active', endDate: { $lt: getDateKey() } }, { status: 'expired' });
}

function daysLeft(endDate) {
  return Math.round((Date.parse(endDate) - Date.parse(getDateKey())) / 86400000);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('goal')
    .setDescription('Apne learning goals')
    .addSubcommand((s) =>
      s.setName('create').setDescription('Naya goal banao')
        .addStringOption((o) => o.setName('title').setDescription('Goal (e.g. Complete React Basics)').setRequired(true).setMaxLength(100))
        .addIntegerOption((o) => o.setName('days').setDescription(`Kitne din mein (${g.minDays}-${g.maxDays})`).setRequired(true).setMinValue(g.minDays).setMaxValue(g.maxDays))
        .addIntegerOption((o) => o.setName('target').setDescription(`Kitne topics/steps (${g.minTarget}-${g.maxTarget})`).setRequired(true).setMinValue(g.minTarget).setMaxValue(g.maxTarget))
        .addStringOption((o) =>
          o.setName('type').setDescription('Goal ka type (project complete karne pe Builder badge)')
            .addChoices({ name: 'Learning', value: 'learning' }, { name: 'Project', value: 'project' })
        )
    )
    .addSubcommand((s) =>
      s.setName('update').setDescription('Goal ka progress badhao')
        .addStringOption((o) => o.setName('goal').setDescription('Kaun sa goal').setRequired(true).setAutocomplete(true))
        .addIntegerOption((o) => o.setName('amount').setDescription(`Kitna progress (1-${g.maxProgressPerUpdate}, default 1)`).setMinValue(1).setMaxValue(g.maxProgressPerUpdate))
    )
    .addSubcommand((s) => s.setName('view').setDescription('Apne goals dekho')),

  // Goal chunte waqt suggestions
  async autocomplete(interaction) {
    const goals = await Goal.find({ discordId: interaction.user.id, status: 'active' }).limit(10);
    await interaction.respond(
      goals.map((x) => ({ name: `${x.title} (${x.progress}/${x.targetCount})`.slice(0, 100), value: String(x._id) }))
    );
  },

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const discordId = interaction.user.id;
    await getOrCreateUser(interaction.user);
    await expireOld(discordId);

    // ---------- CREATE ----------
    if (sub === 'create') {
      const activeCount = await Goal.countDocuments({ discordId, status: 'active' });
      if (activeCount >= g.maxActive) {
        return interaction.reply({ content: `❌ Ek saath max ${g.maxActive} active goals ho sakte hain. Pehle koi complete karo.`, flags: ephemeral });
      }
      const today = getDateKey();
      const days = interaction.options.getInteger('days');
      const goal = await Goal.create({
        discordId,
        title: interaction.options.getString('title'),
        type: interaction.options.getString('type') || 'learning',
        targetCount: interaction.options.getInteger('target'),
        startDate: today,
        endDate: shiftDateKey(today, days - 1),
      });
      const embed = new EmbedBuilder()
        .setTitle('🎯 Goal Created!')
        .setColor(0x2ecc71)
        .setDescription(`**${goal.title}**`)
        .addFields(
          { name: 'Target', value: `${goal.targetCount} topics`, inline: true },
          { name: 'Duration', value: `${days} days`, inline: true },
          { name: 'Reward', value: `+${config.xp.goalComplete} XP on complete`, inline: true }
        )
        .setFooter({ text: '/goal update se progress badhao (din mein ek hi baar)' });
      return interaction.reply({ embeds: [embed] });
    }

    // ---------- UPDATE ----------
    if (sub === 'update') {
      const goalId = interaction.options.getString('goal');
      const amount = interaction.options.getInteger('amount') || 1;
      if (!isValidObjectId(goalId)) {
        return interaction.reply({ content: '❌ List mein se goal chuno (type karte waqt suggestions aate hain).', flags: ephemeral });
      }
      const goal = await Goal.findOne({ _id: goalId, discordId, status: 'active' });
      if (!goal) return interaction.reply({ content: '❌ Ye goal nahi mila ya active nahi hai.', flags: ephemeral });

      const today = getDateKey();
      if (goal.lastUpdateDate === today) {
        return interaction.reply({ content: '⏳ Is goal ka aaj ka update ho chuka hai. Kal phir update karna!', flags: ephemeral });
      }

      goal.progress = Math.min(goal.targetCount, goal.progress + amount);
      goal.lastUpdateDate = today;

      let completedNow = false;
      if (goal.progress >= goal.targetCount) {
        goal.status = 'completed';
        goal.completedAt = new Date();
        completedNow = true;
      }
      await goal.save();

      const lines = [`**${goal.title}**`, `${progressBar(goal.progress, goal.targetCount)}  ${goal.progress}/${goal.targetCount}`];
      if (completedNow) {
        const reward = await awardXP(discordId, [{ amount: config.xp.goalComplete, reason: `Goal complete: ${goal.title}`, source: 'goal', ref: String(goal._id) }]);
        lines.push(`\n🎉 **Goal complete!** +${config.xp.goalComplete} XP`);
        if (reward.leveledUp) lines.push(`🆙 Level Up! Ab Level ${reward.level}`);
        const badges = await checkBadges(discordId);
        for (const b of badges) lines.push(`${b.emoji} Naya badge: **${b.name}**`);
      }
      return interaction.reply({
        embeds: [new EmbedBuilder().setTitle(completedNow ? '🏁 Goal Completed' : '📈 Progress Updated').setColor(completedNow ? 0xf1c40f : 0x3498db).setDescription(lines.join('\n'))],
      });
    }

    // ---------- VIEW ----------
    const goals = await Goal.find({ discordId }).sort({ createdAt: -1 }).limit(8);
    if (!goals.length) {
      return interaction.reply({ content: 'Abhi koi goal nahi hai. `/goal create` se banao! 🎯', flags: ephemeral });
    }
    const icon = { active: '🟢', completed: '✅', expired: '⌛' };
    const lines = goals.map((x) => {
      const extra = x.status === 'active' ? `${daysLeft(x.endDate)} din baaki` : x.status;
      return `${icon[x.status]} **${x.title}** ${x.type === 'project' ? '💻' : ''}\n${progressBar(x.progress, x.targetCount)} ${x.progress}/${x.targetCount} • ${extra}`;
    });
    await interaction.reply({ embeds: [new EmbedBuilder().setTitle('🎯 Your Goals').setColor(0x3498db).setDescription(lines.join('\n\n'))] });
  },
};
