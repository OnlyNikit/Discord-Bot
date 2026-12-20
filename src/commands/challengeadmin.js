// ============================================================
// /challengeadmin create | end  -  Admins only. Create or end challenges.
// ============================================================
const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { isValidObjectId } = require('mongoose');
const config = require('../config');
const Challenge = require('../models/Challenge');
const { requireAdmin } = require('../utils/permissions');
const { getDateKey, shiftDateKey } = require('../utils/dates');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('challengeadmin')
    .setDescription('Admin: create or end challenges')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) =>
      s.setName('create').setDescription('Create a new challenge')
        .addStringOption((o) => o.setName('name').setDescription('Name (e.g. 7-Day Python Challenge)').setRequired(true).setMaxLength(80))
        .addIntegerOption((o) => o.setName('target_days').setDescription('How many days of check-ins are needed').setRequired(true).setMinValue(2).setMaxValue(60))
        .addIntegerOption((o) => o.setName('window_days').setDescription('Days from today to finish it').setRequired(true).setMinValue(2).setMaxValue(90))
        .addStringOption((o) =>
          o.setName('track').setDescription('Which track (default: Any)')
            .addChoices({ name: 'Any', value: 'Any' }, ...config.tracks.map((t) => ({ name: t, value: t })))
        )
        .addStringOption((o) => o.setName('description').setDescription('Short description').setMaxLength(200))
    )
    .addSubcommand((s) =>
      s.setName('end').setDescription('End a challenge')
        .addStringOption((o) => o.setName('challenge').setDescription('Which challenge').setRequired(true).setAutocomplete(true))
    ),

  async autocomplete(interaction) {
    const list = await Challenge.find({ active: true }).limit(25);
    await interaction.respond(list.map((c) => ({ name: c.name.slice(0, 100), value: String(c._id) })));
  },

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;
    const sub = interaction.options.getSubcommand();

    if (sub === 'create') {
      const targetDays = interaction.options.getInteger('target_days');
      const windowDays = interaction.options.getInteger('window_days');
      if (windowDays < targetDays) {
        return interaction.reply({ content: '❌ window_days cannot be smaller than target_days.', flags: MessageFlags.Ephemeral });
      }
      const today = getDateKey();
      const c = await Challenge.create({
        name: interaction.options.getString('name'),
        description: interaction.options.getString('description') || '',
        track: interaction.options.getString('track') || 'Any',
        targetDays,
        startDate: today,
        endDate: shiftDateKey(today, windowDays - 1),
        createdBy: interaction.user.id,
      });
      const embed = new EmbedBuilder()
        .setTitle(`🏁 New Challenge: ${c.name}`)
        .setColor(0xe67e22)
        .setDescription(c.description || 'Join in and check in every day!')
        .addFields(
          { name: 'Track', value: c.track, inline: true },
          { name: 'Target', value: `${c.targetDays} check-in days`, inline: true },
          { name: 'Deadline', value: c.endDate, inline: true },
          { name: 'Reward', value: `+${config.xp.challengeComplete} XP`, inline: true }
        )
        .setFooter({ text: 'Use /challenge join to join' });
      return interaction.reply({ embeds: [embed] });
    }

    // end
    const id = interaction.options.getString('challenge');
    if (!isValidObjectId(id)) return interaction.reply({ content: '❌ Pick a challenge from the list.', flags: MessageFlags.Ephemeral });
    const c = await Challenge.findByIdAndUpdate(id, { active: false });
    if (!c) return interaction.reply({ content: '❌ Challenge not found.', flags: MessageFlags.Ephemeral });
    await interaction.reply({ content: `🛑 The challenge **${c.name}** has been ended.` });
  },
};
