// guildMemberAdd.js - Naya member aate hi welcome message + join date save.
const { Events } = require('discord.js');
const { welcomeChannelId, rulesChannelId } = require('../config');
const { getOrCreateUser } = require('../utils/userHelper');

module.exports = {
  name: Events.GuildMemberAdd,
  async execute(member) {
    if (member.user.bot) return; // bots ko welcome nahi karna

    // 1) Join date database mein save (user record banate hi joinedAt set ho jaata hai)
    await getOrCreateUser(member.user);

    // 2) Welcome channel dhundo (na mile toh server ka system channel)
    const channel =
      member.guild.channels.cache.get(welcomeChannelId) || member.guild.systemChannel;
    if (!channel) return;

    // 3) Welcome message
    const rulesLink = rulesChannelId ? `<#${rulesChannelId}>` : '#rules';
    await channel.send(
      `👋 Welcome ${member}!\n\n` +
        `Your learning journey starts here.\n` +
        `Apna learning track chuno, roz progress share karo aur streak banao!\n\n` +
        `📜 Pehle rules padho: ${rulesLink}\n` +
        `🔥 Roz \`/checkin\` karo\n` +
        `📚 \`/help\` se saari commands dekho`
    );
  },
};
