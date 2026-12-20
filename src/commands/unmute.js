// /unmute - Admin: remove a timeout.
const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { requireAdmin } = require('../utils/permissions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unmute')
    .setDescription("Admin: remove a member's timeout")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('user').setDescription('Who to unmute').setRequired(true)),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;

    const user = interaction.options.getUser('user');
    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (!member) return interaction.reply({ content: '❌ This member was not found in the server.', flags: MessageFlags.Ephemeral });
    if (!member.moderatable) {
      return interaction.reply({ content: "❌ I cannot remove this member's timeout (check the bot's role or permission).", flags: MessageFlags.Ephemeral });
    }

    await member.timeout(null);
    await interaction.reply({ content: `🔊 The timeout of <@${user.id}> was removed.` });
  },
};
