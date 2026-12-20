// ============================================================
// /goal create | update | view  -  Personal goals.
// Rules (you can change them in config.js): max 3 active goals, at least 7 days, at least 5 as target,
// only one update per day, and XP is given when a goal is completed (once).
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

// Goals whose deadline has passed are marked "expired"
async function expireOld(discordId) {
  await Goal.updateMany({ discordId, status: 'active', endDate: { $lt: getDateKey() } }, { status: 'expired' });
}

function daysLeft(endDate) {
  return Math.round((Date.parse(endDate) - Date.parse(getDateKey())) / 86400000);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('goal')
    .setDescription('Your learning goals')
    .addSubcommand((s) =>
      s.setName('create').setDescription('Create a new goal')
        .addStringOption((o) => o.setName('title').setDescription('Goal (e.g. Complete React Basics)').setRequired(true).setMaxLength(100))
        .addIntegerOption((o) => o.setName('days').setDescription(`Within how many days (${g.minDays}-${g.maxDays})`).setRequired(true).setMinValue(g.minDays).setMaxValue(g.maxDays))
        .addIntegerOption((o) => o.setName('target').setDescription(`How many topics/steps (${g.minTarget}-${g.maxTarget})`).setRequired(true).setMinValue(g.minTarget).setMaxValue(g.maxTarget))
        .addStringOption((o) =>
          o.setName('type').setDescription('Goal type (a completed project earns the Builder badge)')
            .addChoices({ name: 'Learning', value: 'learning' }, { name: 'Project', value: 'project' })
        )
    )
    .addSubcommand((s) =>
      s.setName('update').setDescription('Add progress to a goal')
        .addStringOption((o) => o.setName('goal').setDescription('Which goal').setRequired(true).setAutocomplete(true))
        .addIntegerOption((o) => o.setName('amount').setDescription(`How much progress (1-${g.maxProgressPerUpdate}, default 1)`).setMinValue(1).setMaxValue(g.maxProgressPerUpdate))
    )
    .addSubcommand((s) => s.setName('view').setDescription('See your goals')),

  // Suggestions while you choose a goal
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
        return interaction.reply({ content: `❌ You can have at most ${g.maxActive} active goals at a time. Complete one first.`, flags: ephemeral });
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
        .setFooter({ text: 'Use /goal update to add progress (once a day)' });
      return interaction.reply({ embeds: [embed] });
    }

    // ---------- UPDATE ----------
    if (sub === 'update') {
      const goalId = interaction.options.getString('goal');
      const amount = interaction.options.getInteger('amount') || 1;
      if (!isValidObjectId(goalId)) {
        return interaction.reply({ content: '❌ Pick a goal from the list (suggestions appear as you type).', flags: ephemeral });
      }
      const goal = await Goal.findOne({ _id: goalId, discordId, status: 'active' });
      if (!goal) return interaction.reply({ content: '❌ This goal was not found or is not active.', flags: ephemeral });

      const today = getDateKey();
      if (goal.lastUpdateDate === today) {
        return interaction.reply({ content: '⏳ You already updated this goal today. Update it again tomorrow!', flags: ephemeral });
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
        if (reward.leveledUp) lines.push(`🆙 Level Up! You are now Level ${reward.level}`);
        const badges = await checkBadges(discordId);
        for (const b of badges) lines.push(`${b.emoji} New badge: **${b.name}**`);
      }
      return interaction.reply({
        embeds: [new EmbedBuilder().setTitle(completedNow ? '🏁 Goal Completed' : '📈 Progress Updated').setColor(completedNow ? 0xf1c40f : 0x3498db).setDescription(lines.join('\n'))],
      });
    }

    // ---------- VIEW ----------
    const goals = await Goal.find({ discordId }).sort({ createdAt: -1 }).limit(8);
    if (!goals.length) {
      return interaction.reply({ content: 'You have no goals yet. Create one with `/goal create`! 🎯', flags: ephemeral });
    }
    const icon = { active: '🟢', completed: '✅', expired: '⌛' };
    const lines = goals.map((x) => {
      const extra = x.status === 'active' ? `${daysLeft(x.endDate)} days left` : x.status;
      return `${icon[x.status]} **${x.title}** ${x.type === 'project' ? '💻' : ''}\n${progressBar(x.progress, x.targetCount)} ${x.progress}/${x.targetCount} • ${extra}`;
    });
    await interaction.reply({ embeds: [new EmbedBuilder().setTitle('🎯 Your Goals').setColor(0x3498db).setDescription(lines.join('\n\n'))] });
  },
};
