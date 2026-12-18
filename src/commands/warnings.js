// /warnings - Admin: kisi member ki warnings ki list.
const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const Warning = require('../models/Warning');
const { requireAdmin } = require('../utils/permissions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('warnings')
    .setDescription('Admin: member ki warnings dekho')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addUserOption((o) => o.setName('user').setDescription('Kiski warnings').setRequired(true)),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;
    const target = interaction.options.getUser('user');

    const total = await Warning.countDocuments({ discordId: target.id });
    const list = await Warning.find({ discordId: target.id }).sort({ createdAt: -1 }).limit(10);
    if (!list.length) return interaction.reply({ content: `✅ <@${target.id}> ki koi warning nahi hai.`, flags: MessageFlags.Ephemeral });

    const lines = list.map((w) => `• ${w.createdAt.toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata' })} – ${w.reason} (by <@${w.moderatorId}>)`);
    await interaction.reply({
      embeds: [new EmbedBuilder().setColor(0xf39c12).setTitle(`⚠️ Warnings: ${target.username} (${total})`).setDescription(lines.join('\n'))],
      flags: MessageFlags.Ephemeral,
    });
  },
};
