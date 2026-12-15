// ============================================================
// validateEnv.js  -  Start hone se pehle check karta hai ki zaroori
// environment variables set hain. Nahi hain toh saaf message deke band.
// (Hosting pe "bot kyun nahi chal raha" ka sabse common reason yahi hota hai.)
// ============================================================
const REQUIRED = ['DISCORD_TOKEN', 'CLIENT_ID', 'GUILD_ID', 'MONGODB_URI'];

function validateEnv() {
  const missing = REQUIRED.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.error('❌ Ye environment variables missing hain: ' + missing.join(', '));
    console.error('   Local pe .env file mein, hosting pe dashboard ke Environment section mein add karo.');
    process.exit(1);
  }
}

module.exports = validateEnv;
