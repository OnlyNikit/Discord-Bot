// ============================================================
// index.js  -  Bot yahin se start hota hai (entry point).
// Kaam: env check -> client banao -> commands & events load -> health server
//       -> DB connect -> commands register -> login.
// ============================================================
const fs = require("fs");
const path = require("path");
const { Client, Collection, GatewayIntentBits } = require("discord.js");
const config = require("./src/config");
const validateEnv = require("./src/utils/validateEnv");
const connectDatabase = require("./src/database/connect");
const registerCommands = require("./src/utils/registerCommands");
const startServer = require("./src/server");

// 0) Zaroori env variables check
validateEnv();

// Intents = bot ko Discord se kaun si cheezein sunni hain
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds, // server ki basic info
    GatewayIntentBits.GuildMembers, // naya member join hone ki khabar (Portal mein ON karna hoga)
  ],
});

// ---------- Commands load karna ----------
client.commands = new Collection();
const commandsPath = path.join(__dirname, "src", "commands");
for (const file of fs
  .readdirSync(commandsPath)
  .filter((f) => f.endsWith(".js"))) {
  const command = require(path.join(commandsPath, file));
  client.commands.set(command.data.name, command);
}

// ---------- Events load karna ----------
const eventsPath = path.join(__dirname, "src", "events");
for (const file of fs
  .readdirSync(eventsPath)
  .filter((f) => f.endsWith(".js"))) {
  const event = require(path.join(eventsPath, file));
  if (event.once) client.once(event.name, (...args) => event.execute(...args));
  else client.on(event.name, (...args) => event.execute(...args));
}

// ---------- Crash se bachav ----------
// Koi unexpected error aaye toh bot band na ho, bas log ho jaye.
process.on("unhandledRejection", (err) =>
  console.error("Unhandled rejection:", err),
);
process.on("uncaughtException", (err) =>
  console.error("Uncaught exception:", err),
);

// Hosting platform band/restart karta hai toh saaf tareeke se disconnect
process.on("SIGTERM", async () => {
  console.log("SIGTERM mila, bot band ho raha hai...");
  await client.destroy();
  process.exit(0);
});

// ---------- Start ----------
(async () => {
  // Health server sabse pehle, taaki hosting ko port turant mil jaye
  startServer(client);

  await connectDatabase();

  if (config.autoRegisterCommands) {
    const count = await registerCommands();
    console.log(`✅ ${count} slash commands register ho gayi`);
  }

  await client.login(config.token);
})().catch((err) => {
  console.error("❌ Bot start nahi ho paya:", err);
  process.exit(1);
});
