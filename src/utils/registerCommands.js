// ============================================================
// registerCommands.js  -  Registers the slash commands with Discord.
// It is used in 2 places:
//   1) index.js  - when the bot starts (if AUTO_REGISTER_COMMANDS=true)
//   2) deploy-commands.js - by hand (npm run deploy)
// ============================================================
const fs = require('fs');
const path = require('path');
const { REST, Routes } = require('discord.js');
const { token, clientId, guildId } = require('../config');

// appId: the bot's real Application ID (it comes from client.application.id after login).
// If it is not given, CLIENT_ID from .env is used (for the manual 'npm run deploy').
async function registerCommands(appId = clientId) {
  const commands = [];
  const commandsPath = path.join(__dirname, '..', 'commands');
  for (const file of fs.readdirSync(commandsPath).filter((f) => f.endsWith('.js'))) {
    commands.push(require(path.join(commandsPath, file)).data.toJSON());
  }

  const rest = new REST({ version: '10' }).setToken(token);
  // Guild (server) commands update instantly
  await rest.put(Routes.applicationGuildCommands(appId, guildId), { body: commands });
  return commands.length;
}

module.exports = registerCommands;
