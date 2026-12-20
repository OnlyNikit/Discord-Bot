// ============================================================
// config.js  -  All settings in one place.
// Change XP values, quiz rules, goal limits, levels, tracks and more right here.
// You do not need to touch any other code.
// ============================================================
require('dotenv').config(); // loads the values from the local .env file (a host provides them itself)

// Hosting panels sometimes add extra spaces or quotes ("...") around a value.
// This function removes them, so a wrong ID does not cause errors.
const clean = (v) => (v ? v.trim().replace(/^["']|["']$/g, '').trim() : v);

module.exports = {
  // ---------- Values that come from .env ----------
  token: clean(process.env.DISCORD_TOKEN),
  clientId: clean(process.env.CLIENT_ID),
  guildId: clean(process.env.GUILD_ID),
  mongoUri: clean(process.env.MONGODB_URI),
  welcomeChannelId: clean(process.env.WELCOME_CHANNEL_ID),
  rulesChannelId: clean(process.env.RULES_CHANNEL_ID),
  modLogChannelId: clean(process.env.MOD_LOG_CHANNEL_ID), // warn/report logs go here (optional)
  geminiApiKey: clean(process.env.GEMINI_API_KEY),        // for the quiz generator (optional)
  geminiModel: clean(process.env.GEMINI_MODEL) || 'gemini-3.5-flash-lite',

  // The hosting platform sets PORT itself. Locally 3000 is used.
  port: process.env.PORT || 3000,

  // Register the slash commands every time the bot starts? (default: yes)
  autoRegisterCommands: process.env.AUTO_REGISTER_COMMANDS !== 'false',

  // Days are counted in this timezone (a new day starts at midnight IST)
  timezone: 'Asia/Kolkata',

  // These tracks (domains) appear in the dropdowns of /checkin and the quiz
  tracks: ['Web Development', 'DSA', 'Python', 'App Development', 'AI / ML', 'Other'],

  // The text shown by /rules
  rules: [
    'Be respectful to everyone.',
    'No spam and no fake check-ins.',
    'Help others, and do not be shy to ask your doubts.',
    'Post in the right channel.',
    'Learn every day, check in every day!',
  ],

  // ---------- XP ----------
  // Hours never give XP (they cannot be verified).
  xp: {
    checkIn: 10,          // a valid daily check-in
    proofBonus: 5,        // check-in with a proof link
    streakEvery: 7,       // a bonus on every 7th streak day
    streakMilestone: 30,
    goalComplete: 50,
    challengeComplete: 100,
    manualMax: 500,       // the most XP an admin can give in one /xp give
  },

  // ---------- Levels ----------
  // levels[i] = total XP needed for Level (i+1). After the last level, a new level every levelStep XP.
  levels: [0, 100, 250, 500, 900, 1400, 2000, 2800, 3800, 5000],
  levelStep: 1500,

  // ---------- Quiz ----------
  quiz: {
    secondsPerQuestion: 30,
    defaultQuestions: 5,
    maxQuestions: 10,
    perCorrect: { easy: 1, medium: 2, hard: 3 }, // only for NEW questions (not already answered correctly)
    completeBonus: 5,   // for finishing a quiz (needs at least 1 new correct answer)
    perfectBonus: 10,   // all answers correct (at least 3 questions)
    dailyXpCap: 30,     // the most XP one person can earn from quizzes in a day
  },

  // ---------- Goals ----------
  goals: {
    maxActive: 3,
    minDays: 7,
    maxDays: 60,
    minTarget: 5,
    maxTarget: 100,
    maxProgressPerUpdate: 3, // the most progress in one update, and only one update per day
  },

  // ---------- LeetCode ----------
  leetcode: {
    // The public LeetCode GraphQL address. Change it only if you use your own proxy (LEETCODE_API_URL in .env).
    apiUrl: clean(process.env.LEETCODE_API_URL) || 'https://leetcode.com/graphql',
    xp: { easy: 5, medium: 10, hard: 20 }, // XP for the FIRST time a problem is solved
    importHistory: true,     // on /leetcode verify, count problems solved BEFORE linking (by difficulty, same XP as new ones)
    dailyBonus: 10,          // extra XP for solving the question that /leetcode daily suggested
    dailyXpCap: 100,         // the most problem XP one person can earn from LeetCode in a day
    syncCooldownSeconds: 60, // how often /leetcode sync can be used
    verifyMinutes: 30,       // how long the verification code stays valid
    maxTopics: 5,            // how many topics a member can pick for the daily question
    maxRerollsPerDay: 3,     // "Another question" button limit per day
    // "auto" difficulty: Easy until you have solved this many Easy problems, then Medium, then Medium + Hard.
    autoEasyUntil: 20,
    autoMediumUntil: 40,
    // Topics members can pick (name = what they see, slug = LeetCode's tag name)
    topics: [
      { name: 'Array', slug: 'array' },
      { name: 'String', slug: 'string' },
      { name: 'Hash Table', slug: 'hash-table' },
      { name: 'Math', slug: 'math' },
      { name: 'Two Pointers', slug: 'two-pointers' },
      { name: 'Sliding Window', slug: 'sliding-window' },
      { name: 'Binary Search', slug: 'binary-search' },
      { name: 'Sorting', slug: 'sorting' },
      { name: 'Stack', slug: 'stack' },
      { name: 'Linked List', slug: 'linked-list' },
      { name: 'Recursion', slug: 'recursion' },
      { name: 'Backtracking', slug: 'backtracking' },
      { name: 'Tree', slug: 'tree' },
      { name: 'Binary Search Tree', slug: 'binary-search-tree' },
      { name: 'Heap (Priority Queue)', slug: 'heap-priority-queue' },
      { name: 'Graph', slug: 'graph' },
      { name: 'Depth-First Search', slug: 'depth-first-search' },
      { name: 'Breadth-First Search', slug: 'breadth-first-search' },
      { name: 'Dynamic Programming', slug: 'dynamic-programming' },
      { name: 'Greedy', slug: 'greedy' },
      { name: 'Bit Manipulation', slug: 'bit-manipulation' },
      { name: 'Matrix', slug: 'matrix' },
      { name: 'Trie', slug: 'trie' },
      { name: 'Prefix Sum', slug: 'prefix-sum' },
      { name: 'Union Find', slug: 'union-find' },
    ],
  },

  // ---------- Moderation ----------
  moderation: {
    maxMuteMinutes: 40320, // Discord's timeout limit = 28 days
  },
};
