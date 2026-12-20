// ============================================================
// modLog.js  -  Sends logs (warn, report, etc.) to the mod-log channel.
// If MOD_LOG_CHANNEL_ID is not set, it quietly does nothing.
// ============================================================
const { modLogChannelId } = require('../config');

async function sendModLog(client, embed) {
  if (!modLogChannelId) return;
  try {
    const channel = await client.channels.fetch(modLogChannelId);
    if (channel) await channel.send({ embeds: [embed] });
  } catch (err) {
    console.error('Could not send the mod log:', err.message);
  }
}

module.exports = { sendModLog };
