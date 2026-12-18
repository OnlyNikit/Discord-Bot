// /unmute - Admin: timeout hata do.
const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { requireAdmin } = require('../utils/permissions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unmute')
    .setDescription('Admin: member ka timeout hatao')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('user').setDescription('Kise unmute karna hai').setRequired(true)),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;

    const user = interaction.options.getUser('user');
    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (!member) return interaction.reply({ content: '❌ Ye member server mein nahi mila.', flags: MessageFlags.Ephemeral });
    if (!member.moderatable) {
      return interaction.reply({ content: '❌ Main is member ka timeout nahi hata sakta (bot role ya permission check karo).', flags: MessageFlags.Ephemeral });
    }

    await member.timeout(null);
    await interaction.reply({ content: `🔊 <@${user.id}> ka timeout hata diya.` });
  },
};
