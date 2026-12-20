// ============================================================
// validateEnv.js  -  Before starting, checks that the required environment
// variables are set. If they are not, it prints a clear message and stops.
// (On a host, this is the most common reason for "why is my bot not running".)
// ============================================================
const REQUIRED = ['DISCORD_TOKEN', 'CLIENT_ID', 'GUILD_ID', 'MONGODB_URI'];

function validateEnv() {
  const missing = REQUIRED.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.error('❌ These environment variables are missing: ' + missing.join(', '));
    console.error('   Add them in the .env file (locally) or in the Environment section of your host (online).');
    process.exit(1);
  }
}

module.exports = validateEnv;

// ------------------------------------------------------------
// At startup, shows the status of the optional settings in the logs (it never shows the values).
// If a key was added with a wrong name (like GEMINI_KEY), it tells you.
// ------------------------------------------------------------
function logOptionalConfig() {
  const yes = (v) => (v && String(v).trim() ? '✅ set' : '❌ missing');
  console.log(
    `⚙️  Config: Gemini key ${yes(process.env.GEMINI_API_KEY)} • mod-log channel ${yes(process.env.MOD_LOG_CHANNEL_ID)} ` +
      `• welcome channel ${yes(process.env.WELCOME_CHANNEL_ID)} • rules channel ${yes(process.env.RULES_CHANNEL_ID)}`
  );

  const lookalikes = Object.keys(process.env).filter(
    (k) => /gemini/i.test(k) && k !== 'GEMINI_API_KEY' && k !== 'GEMINI_MODEL'
  );
  if (lookalikes.length > 0) {
    console.warn(`⚠️ Found these variables: ${lookalikes.join(', ')}. The name must be exactly GEMINI_API_KEY (capital letters, underscores).`);
  }
  if (process.env.GEMINI_API_KEY === undefined && Object.keys(process.env).some((k) => k.trim() === 'GEMINI_API_KEY' && k !== 'GEMINI_API_KEY')) {
    console.warn('⚠️ The name GEMINI_API_KEY has an extra space. Remove the space from the name.');
  }
}

module.exports.logOptionalConfig = logOptionalConfig;
