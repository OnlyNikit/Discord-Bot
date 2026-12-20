// ============================================================
// permissions.js  -  Permission check for the admin commands.
// The commands also use setDefaultMemberPermissions (Discord hides them from other members).
// This is the second layer of safety.
// ============================================================
const { PermissionFlagsBits, MessageFlags } = require('discord.js');

function isAdmin(interaction) {
  return Boolean(interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild));
}

// If the person is not an admin, it replies and returns false
async function requireAdmin(interaction) {
  if (isAdmin(interaction)) return true;
  await interaction.reply({
    content: '🚫 This command is only for admins/moderators (the Manage Server permission is needed).',
    flags: MessageFlags.Ephemeral,
  });
  return false;
}

module.exports = { isAdmin, requireAdmin };
