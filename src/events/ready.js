// ready.js - Runs once, as soon as the bot is online.
const { Events } = require('discord.js');

module.exports = {
  name: Events.ClientReady,
  once: true,
  execute(client) {
    console.log(`🤖 ${client.user.tag} is online!`);
  },
};
