// ============================================================
// registerCommands.js  -  Slash commands ko Discord pe register karta hai.
// Ye 2 jagah use hota hai:
//   1) index.js  - bot start hote hi (AUTO_REGISTER_COMMANDS=true ho toh)
//   2) deploy-commands.js - manually (npm run deploy)
// ============================================================
const fs = require('fs');
const path = require('path');
const { REST, Routes } = require('discord.js');
const { token, clientId, guildId } = require('../config');

// appId: bot ki asli Application ID (login ke baad client.application.id se aati hai).
// Na di jaye toh .env wali CLIENT_ID use hoti hai (manual 'npm run deploy' ke liye).
async function registerCommands(appId = clientId) {
  const commands = [];
  const commandsPath = path.join(__dirname, '..', 'commands');
  for (const file of fs.readdirSync(commandsPath).filter((f) => f.endsWith('.js'))) {
    commands.push(require(path.join(commandsPath, file)).data.toJSON());
  }

  const rest = new REST({ version: '10' }).setToken(token);
  // Guild (server) commands turant update hote hain
  await rest.put(Routes.applicationGuildCommands(appId, guildId), { body: commands });
  return commands.length;
}

module.exports = registerCommands;
