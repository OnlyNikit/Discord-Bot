// ============================================================
// index.js  -  Bot yahin se start hota hai (entry point).
// Kaam: env check -> client banao -> commands & events load -> health server
//       -> DB connect -> commands register -> login.
// ============================================================
const fs = require('fs');
const path = require('path');
const { Client, Collection, GatewayIntentBits, Events } = require('discord.js');
const config = require('./src/config');
const validateEnv = require('./src/utils/validateEnv');
const connectDatabase = require('./src/database/connect');
const registerCommands = require('./src/utils/registerCommands');
const startServer = require('./src/server');

// 0) Zaroori env variables check
validateEnv();

// Intents = bot ko Discord se kaun si cheezein sunni hain
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,       // server ki basic info
    GatewayIntentBits.GuildMembers, // naya member join hone ki khabar (Portal mein ON karna hoga)
  ],
});

// ---------- Commands load karna ----------
client.commands = new Collection();
const commandsPath = path.join(__dirname, 'src', 'commands');
for (const file of fs.readdirSync(commandsPath).filter((f) => f.endsWith('.js'))) {
  const command = require(path.join(commandsPath, file));
  client.commands.set(command.data.name, command);
}

// ---------- Events load karna ----------
const eventsPath = path.join(__dirname, 'src', 'events');
for (const file of fs.readdirSync(eventsPath).filter((f) => f.endsWith('.js'))) {
  const event = require(path.join(eventsPath, file));
  if (event.once) client.once(event.name, (...args) => event.execute(...args));
  else client.on(event.name, (...args) => event.execute(...args));
}

// ---------- Crash se bachav ----------
// Koi unexpected error aaye toh bot band na ho, bas log ho jaye.
process.on('unhandledRejection', (err) => console.error('Unhandled rejection:', err));
process.on('uncaughtException', (err) => console.error('Uncaught exception:', err));

// Hosting platform band/restart karta hai toh saaf tareeke se disconnect
process.on('SIGTERM', async () => {
  console.log('SIGTERM mila, bot band ho raha hai...');
  await client.destroy();
  process.exit(0);
});

// ---------- Slash commands register (safe tareeke se) ----------
// Ye function login ke BAAD chalta hai. Fail hone par bot band NAHI hota,
// bas logs mein saaf wajah aur fix likh deta hai.
async function setupSlashCommands() {
  const appId = client.application.id; // bot ki asli ID (CLIENT_ID galat ho tab bhi sahi rahegi)

  // Bot jis jis server mein hai, unki list logs mein dikhao (debugging ke liye)
  const servers = client.guilds.cache.map((g) => `${g.name} (${g.id})`);
  console.log(`🏠 Bot in ${servers.length} server(s) mein hai: ${servers.join(', ') || 'koi nahi'}`);

  // Invite link - agar bot server mein nahi hai toh isi se add karo
  const inviteUrl =
    `https://discord.com/oauth2/authorize?client_id=${appId}` +
    `&scope=bot%20applications.commands&permissions=1099511647248`;

  if (config.clientId && config.clientId !== appId) {
    console.warn(`⚠️ CLIENT_ID (${config.clientId}) is token ke bot se match nahi karti. Sahi ID: ${appId}`);
  }

  if (!client.guilds.cache.has(config.guildId)) {
    console.error(`❌ Bot GUILD_ID (${config.guildId}) wale server mein nahi hai, isliye commands register nahi hui.`);
    console.error(`   Ya toh GUILD_ID galat hai (upar wali list se sahi ID lo), ya bot ko is link se add karo:\n   ${inviteUrl}`);
    return;
  }

  try {
    const count = await registerCommands(appId);
    console.log(`✅ ${count} slash commands register ho gayi`);
  } catch (err) {
    console.error(`❌ Commands register nahi hui: ${err.message}`);
    console.error(`   Fix: bot ko is link se dobara add karo (applications.commands scope ke saath):\n   ${inviteUrl}`);
  }
}

// ---------- Start ----------
(async () => {
  // Health server sabse pehle, taaki hosting ko port turant mil jaye
  startServer(client);

  await connectDatabase();

  // Login ke baad "ready" ka intezaar karte hain (tabhi servers ki list milti hai)
  const ready = new Promise((resolve) => client.once(Events.ClientReady, resolve));
  await client.login(config.token);
  await ready;

  if (config.autoRegisterCommands) await setupSlashCommands();
})().catch((err) => {
  console.error('❌ Bot start nahi ho paya:', err);
  process.exit(1);
});
