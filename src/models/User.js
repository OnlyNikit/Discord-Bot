// ============================================================
// User.js  -  One document per member (profile + stats + XP).
// ============================================================
const { Schema, model } = require('mongoose');

const userSchema = new Schema(
  {
    discordId: { type: String, required: true, unique: true },
    username: String,
    joinedAt: { type: Date, default: Date.now },

    track: { type: String, default: 'Not set' },

    currentStreak: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    totalCheckIns: { type: Number, default: 0 },
    totalHours: { type: Number, default: 0 }, // "Reported Hours" - not verified, for information only
    lastCheckInDate: { type: String, default: null }, // "YYYY-MM-DD"

    xp: { type: Number, default: 0 },          // total XP (the level is worked out from this)
    quizPoints: { type: Number, default: 0 },  // XP earned from quizzes (used by the quiz leaderboard)
    badges: { type: [String], default: [] },   // badge ids

    // ----- LeetCode (see src/services/leetcodeService.js) -----
    lcUsername: { type: String, unique: true, sparse: true }, // set only after verification
    lcPendingUsername: String,                  // waiting for verification
    lcVerifyCode: String,
    lcVerifyExpires: Date,
    lcVerifiedAt: Date,                         // only solves after the start of this day earn XP
    lcLastSync: Date,
    lcImportedAt: Date,                         // when the old (before-link) solves were counted
    lcImported: {                               // how many old solves were already counted, per difficulty
      easy: { type: Number, default: 0 },
      medium: { type: Number, default: 0 },
      hard: { type: Number, default: 0 },
    },
    lcTopics: { type: [String], default: [] },  // topic slugs picked for the daily question
    lcDifficulty: { type: String, default: 'auto' }, // auto | easy | medium | hard | mix
    lcEasy: { type: Number, default: 0 },       // problems solved through the bot (each earns XP once)
    lcMedium: { type: Number, default: 0 },
    lcHard: { type: Number, default: 0 },
    lcPoints: { type: Number, default: 0 },     // XP earned from LeetCode (used by the LeetCode leaderboard)
    lcTotals: {                                 // numbers shown on the LeetCode profile itself (information only)
      all: { type: Number, default: 0 },
      easy: { type: Number, default: 0 },
      medium: { type: Number, default: 0 },
      hard: { type: Number, default: 0 },
      ranking: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

module.exports = model('User', userSchema);
