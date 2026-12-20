// ============================================================
// index.js  -  The bot starts here (entry point).
// What it does: check env -> create client -> load commands and events
//               -> health server -> connect database -> login -> register commands.
// ============================================================
const fs = require('fs');
const path = require('path');
const { Client, Collection, GatewayIntentBits, Events } = require('discord.js');
const config = require('./src/config');
const validateEnv = require('./src/utils/validateEnv');
const { logOptionalConfig } = require('./src/utils/validateEnv');
const connectDatabase = require('./src/database/connect');
const registerCommands = require('./src/utils/registerCommands');
const startServer = require('./src/server');

// 0) Check the required environment variables
validateEnv();
logOptionalConfig();

// Intents = what the bot wants to hear about from Discord
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,       // basic server info
    GatewayIntentBits.GuildMembers, // news about new members (must be turned ON in the Developer Portal)
  ],
});

// ---------- Load commands ----------
client.commands = new Collection();
const commandsPath = path.join(__dirname, 'src', 'commands');
for (const file of fs.readdirSync(commandsPath).filter((f) => f.endsWith('.js'))) {
  const command = require(path.join(commandsPath, file));
  client.commands.set(command.data.name, command);
}

// ---------- Load events ----------
const eventsPath = path.join(__dirname, 'src', 'events');
for (const file of fs.readdirSync(eventsPath).filter((f) => f.endsWith('.js'))) {
  const event = require(path.join(eventsPath, file));
  if (event.once) client.once(event.name, (...args) => event.execute(...args));
  else client.on(event.name, (...args) => event.execute(...args));
}

// ---------- Crash protection ----------
// If something unexpected goes wrong, the bot should keep running and just log it.
process.on('unhandledRejection', (err) => console.error('Unhandled rejection:', err));
process.on('uncaughtException', (err) => console.error('Uncaught exception:', err));

// When the host stops or restarts the bot, disconnect cleanly
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down the bot...');
  await client.destroy();
  process.exit(0);
});

// ---------- Register slash commands (the safe way) ----------
// This runs AFTER login. If it fails, the bot does NOT stop.
// It only writes the reason and the fix in the logs.
async function setupSlashCommands() {
  const appId = client.application.id; // the bot's real ID (stays correct even if CLIENT_ID is wrong)

  // Show the servers the bot is in (helps with debugging)
  const servers = client.guilds.cache.map((g) => `${g.name} (${g.id})`);
  console.log(`🏠 The bot is in ${servers.length} server(s): ${servers.join(', ') || 'none'}`);

  // Invite link - use it if the bot is not in your server yet
  const inviteUrl =
    `https://discord.com/oauth2/authorize?client_id=${appId}` +
    `&scope=bot%20applications.commands&permissions=1099511647248`;

  if (config.clientId && config.clientId !== appId) {
    console.warn(`⚠️ CLIENT_ID (${config.clientId}) does not match this token's bot. Correct ID: ${appId}`);
  }

  if (!client.guilds.cache.has(config.guildId)) {
    console.error(`❌ The bot is not in the GUILD_ID server (${config.guildId}), so commands were not registered.`);
    console.error(`   Either GUILD_ID is wrong (use the correct ID from the list above) or add the bot with this link:\n   ${inviteUrl}`);
    return;
  }

  try {
    const count = await registerCommands(appId);
    console.log(`✅ ${count} slash commands registered`);
  } catch (err) {
    console.error(`❌ Could not register commands: ${err.message}`);
    console.error(`   Fix: add the bot again with this link (it includes the applications.commands scope):\n   ${inviteUrl}`);
  }
}

// ---------- Start ----------
(async () => {
  // Start the health server first, so the host finds the port right away
  startServer(client);

  await connectDatabase();

  // Wait for "ready" after login (the server list is only available then)
  const ready = new Promise((resolve) => client.once(Events.ClientReady, resolve));
  await client.login(config.token);
  await ready;

  if (config.autoRegisterCommands) await setupSlashCommands();
})().catch((err) => {
  console.error('❌ The bot could not start:', err);
  process.exit(1);
});
