// ============================================================
// deploy-commands.js  -  Manually commands register karne ke liye:  npm run deploy
// (Asli kaam src/utils/registerCommands.js karta hai)
// ============================================================
require('./src/config');
const validateEnv = require('./src/utils/validateEnv');
const registerCommands = require('./src/utils/registerCommands');

validateEnv();
registerCommands()
  .then((count) => console.log(`✅ ${count} commands register ho gayi.`))
  .catch((err) => {
    console.error('❌ Commands register nahi hui:', err.message);
    process.exit(1);
  });
