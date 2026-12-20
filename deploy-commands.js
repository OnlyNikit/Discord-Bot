// ============================================================
// deploy-commands.js  -  Register the slash commands by hand:  npm run deploy
// (The real work is done by src/utils/registerCommands.js)
// ============================================================
require('./src/config');
const validateEnv = require('./src/utils/validateEnv');
const registerCommands = require('./src/utils/registerCommands');

validateEnv();
registerCommands()
  .then((count) => console.log(`✅ ${count} commands registered.`))
  .catch((err) => {
    console.error('❌ Commands were not registered:', err.message);
    process.exit(1);
  });
