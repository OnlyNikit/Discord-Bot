// ============================================================
// modLog.js  -  Warn / report jaise logs mod-log channel mein bhejta hai.
// MOD_LOG_CHANNEL_ID set nahi hai toh chup-chaap kuch nahi karta.
// ============================================================
const { modLogChannelId } = require('../config');

async function sendModLog(client, embed) {
  if (!modLogChannelId) return;
  try {
    const channel = await client.channels.fetch(modLogChannelId);
    if (channel) await channel.send({ embeds: [embed] });
  } catch (err) {
    console.error('Mod log nahi bhej paya:', err.message);
  }
}

module.exports = { sendModLog };
