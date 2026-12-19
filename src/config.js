// ============================================================
// config.js  -  Saari settings ek jagah.
// XP ki values, quiz rules, goal limits, levels, tracks sab yahin badlo.
// Code ko haath lagane ki zaroorat nahi.
// ============================================================
require('dotenv').config(); // local .env file ki values load karta hai (hosting pe platform khud deta hai)

// Hosting panels mein kabhi extra space ya quotes ("...") chale jaate hain.
// Ye function unhe hata deta hai, taaki galat ID ki wajah se error na aaye.
const clean = (v) => (v ? v.trim().replace(/^["']|["']$/g, '').trim() : v);

module.exports = {
  // ---------- .env se aane wali values ----------
  token: clean(process.env.DISCORD_TOKEN),
  clientId: clean(process.env.CLIENT_ID),
  guildId: clean(process.env.GUILD_ID),
  mongoUri: clean(process.env.MONGODB_URI),
  welcomeChannelId: clean(process.env.WELCOME_CHANNEL_ID),
  rulesChannelId: clean(process.env.RULES_CHANNEL_ID),
  modLogChannelId: clean(process.env.MOD_LOG_CHANNEL_ID), // warn/report ke logs yahan jayenge (optional)
  geminiApiKey: clean(process.env.GEMINI_API_KEY),        // quiz generator ke liye (optional)
  geminiModel: clean(process.env.GEMINI_MODEL) || 'gemini-2.5-flash',

  // Hosting platform PORT khud deta hai. Local pe 3000 chalega.
  port: process.env.PORT || 3000,

  // Bot start hote hi slash commands register ho jayein? (default: haan)
  autoRegisterCommands: process.env.AUTO_REGISTER_COMMANDS !== 'false',

  // Din ki ginti is timezone ke hisaab se hogi (raat 12 baje IST pe naya din)
  timezone: 'Asia/Kolkata',

  // /checkin aur quiz mein yahi tracks (domains) dropdown mein dikhenge
  tracks: ['Web Development', 'DSA', 'Python', 'App Development', 'AI / ML', 'Other'],

  rules: [
    'Sabke saath respect se baat karo.',
    'Spam ya fake check-in mat karo.',
    'Doosron ki help karo, doubts poochne mein sharmao mat.',
    'Sahi channel mein sahi baat likho.',
    'Roz seekho, roz check-in karo!',
  ],

  // ---------- XP ----------
  // Hours se XP NAHI milta (hours verify nahi ho sakte).
  xp: {
    checkIn: 10,          // valid daily check-in
    proofBonus: 5,        // check-in ke saath proof link
    streakEvery: 7,       // har 7vi streak pe bonus
    streakMilestone: 30,
    goalComplete: 50,
    challengeComplete: 100,
    manualMax: 500,       // admin ek baar mein /xp give se max itna XP de sakta hai
  },

  // ---------- Levels ----------
  // levels[i] = Level (i+1) ke liye total XP. Aakhri level ke baad har +levelStep XP pe naya level.
  levels: [0, 100, 250, 500, 900, 1400, 2000, 2800, 3800, 5000],
  levelStep: 1500,

  // ---------- Quiz ----------
  quiz: {
    secondsPerQuestion: 30,
    defaultQuestions: 5,
    maxQuestions: 10,
    perCorrect: { easy: 1, medium: 2, hard: 3 }, // sirf NAYE (pehle sahi na kiye) sawalon pe
    completeBonus: 5,   // quiz poora karne pe (kam se kam 1 naya sahi jawab ho toh)
    perfectBonus: 10,   // sab sahi (kam se kam 3 sawal)
    dailyXpCap: 30,     // ek din mein quiz se max itna XP
  },

  // ---------- Goals ----------
  goals: {
    maxActive: 3,
    minDays: 7,
    maxDays: 60,
    minTarget: 5,
    maxTarget: 100,
    maxProgressPerUpdate: 3, // ek update mein max itna progress, aur din mein ek hi update
  },

  // ---------- Moderation ----------
  moderation: {
    maxMuteMinutes: 40320, // Discord timeout ki limit = 28 din
  },
};
