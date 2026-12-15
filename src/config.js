// ============================================================
// config.js  -  Saari settings ek jagah.
// Kuch badalna ho (tracks, rules, timezone) toh sirf yahan badlo.
// ============================================================
require('dotenv').config(); // local .env file ki values load karta hai (hosting pe platform khud deta hai)

module.exports = {
  token: process.env.DISCORD_TOKEN,
  clientId: process.env.CLIENT_ID,
  guildId: process.env.GUILD_ID,
  mongoUri: process.env.MONGODB_URI,
  welcomeChannelId: process.env.WELCOME_CHANNEL_ID,
  rulesChannelId: process.env.RULES_CHANNEL_ID,

  // Hosting platform (Render etc.) PORT khud deta hai. Local pe 3000 chalega.
  port: process.env.PORT || 3000,

  // Bot start hote hi slash commands register ho jayein? (default: haan)
  // Isse hosting pe alag se "npm run deploy" chalane ki zaroorat nahi padti.
  autoRegisterCommands: process.env.AUTO_REGISTER_COMMANDS !== 'false',

  // Din ki ginti is timezone ke hisaab se hogi (raat 12 baje IST pe naya din)
  timezone: 'Asia/Kolkata',

  // /checkin mein yahi tracks dropdown mein dikhenge
  tracks: [
    'Web Development',
    'DSA',
    'Python',
    'App Development',
    'AI / ML',
    'Other',
  ],

  // /rules command yahi dikhayega
  rules: [
    'Sabke saath respect se baat karo.',
    'Spam ya fake check-in mat karo.',
    'Doosron ki help karo, doubts poochne mein sharmao mat.',
    'Sahi channel mein sahi baat likho.',
    'Roz seekho, roz check-in karo!',
  ],
};
