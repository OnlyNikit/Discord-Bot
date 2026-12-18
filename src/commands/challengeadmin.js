// ============================================================
// /challengeadmin create | end  -  Sirf admins. Challenges banao/band karo.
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
    .setDescription('Admin: challenges banao ya band karo')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) =>
      s.setName('create').setDescription('Naya challenge banao')
        .addStringOption((o) => o.setName('name').setDescription('Naam (e.g. 7-Day Python Challenge)').setRequired(true).setMaxLength(80))
        .addIntegerOption((o) => o.setName('target_days').setDescription('Kitne din check-in karna hai').setRequired(true).setMinValue(2).setMaxValue(60))
        .addIntegerOption((o) => o.setName('window_days').setDescription('Kitne din ke andar poora karna hai').setRequired(true).setMinValue(2).setMaxValue(90))
        .addStringOption((o) =>
          o.setName('track').setDescription('Kaun sa track (default: Any)')
            .addChoices({ name: 'Any', value: 'Any' }, ...config.tracks.map((t) => ({ name: t, value: t })))
        )
        .addStringOption((o) => o.setName('description').setDescription('Chhota description').setMaxLength(200))
    )
    .addSubcommand((s) =>
      s.setName('end').setDescription('Challenge band karo')
        .addStringOption((o) => o.setName('challenge').setDescription('Kaun sa challenge').setRequired(true).setAutocomplete(true))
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
        return interaction.reply({ content: '❌ window_days, target_days se kam nahi ho sakta.', flags: MessageFlags.Ephemeral });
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
        .setDescription(c.description || 'Shamil ho jao aur roz check-in karo!')
        .addFields(
          { name: 'Track', value: c.track, inline: true },
          { name: 'Target', value: `${c.targetDays} check-in days`, inline: true },
          { name: 'Deadline', value: c.endDate, inline: true },
          { name: 'Reward', value: `+${config.xp.challengeComplete} XP`, inline: true }
        )
        .setFooter({ text: '/challenge join se join karo' });
      return interaction.reply({ embeds: [embed] });
    }

    // end
    const id = interaction.options.getString('challenge');
    if (!isValidObjectId(id)) return interaction.reply({ content: '❌ List mein se challenge chuno.', flags: MessageFlags.Ephemeral });
    const c = await Challenge.findByIdAndUpdate(id, { active: false });
    if (!c) return interaction.reply({ content: '❌ Challenge nahi mila.', flags: MessageFlags.Ephemeral });
    await interaction.reply({ content: `🛑 Challenge **${c.name}** band kar diya gaya.` });
  },
};
