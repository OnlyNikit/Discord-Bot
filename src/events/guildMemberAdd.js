// guildMemberAdd.js - When a new member joins: send a welcome message and save the join date.
const { Events } = require('discord.js');
const { welcomeChannelId, rulesChannelId } = require('../config');
const { getOrCreateUser } = require('../utils/userHelper');

module.exports = {
  name: Events.GuildMemberAdd,
  async execute(member) {
    if (member.user.bot) return; // do not welcome bots

    // 1) Save the join date in the database (joinedAt is set as soon as the user record is created)
    await getOrCreateUser(member.user);

    // 2) Find the welcome channel (if there is none, use the server's system channel)
    const channel =
      member.guild.channels.cache.get(welcomeChannelId) || member.guild.systemChannel;
    if (!channel) return;

    // 3) The welcome message
    const rulesLink = rulesChannelId ? `<#${rulesChannelId}>` : '#rules';
    await channel.send(
      `👋 Welcome ${member}!\n\n` +
        `Your learning journey starts here.\n` +
        `Choose your learning track, share your progress every day and build your streak!\n\n` +
        `📜 Please read the rules first: ${rulesLink}\n` +
        `🔥 Use \`/checkin\` every day\n` +
        `📚 Use \`/help\` to see all the commands`
    );
  },
};
