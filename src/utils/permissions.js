// ============================================================
// permissions.js  -  Admin commands ke liye permission check.
// Commands pe setDefaultMemberPermissions bhi laga hai (Discord UI mein hide hoti hain),
// ye uska doosra safety layer hai.
// ============================================================
const { PermissionFlagsBits, MessageFlags } = require('discord.js');

function isAdmin(interaction) {
  return Boolean(interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild));
}

// Admin nahi hai toh reply karke false deta hai
async function requireAdmin(interaction) {
  if (isAdmin(interaction)) return true;
  await interaction.reply({
    content: '🚫 Ye command sirf admins/moderators (Manage Server permission) ke liye hai.',
    flags: MessageFlags.Ephemeral,
  });
  return false;
}

module.exports = { isAdmin, requireAdmin };
