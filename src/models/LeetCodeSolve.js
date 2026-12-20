// ============================================================
// LeetCodeSolve.js  -  One record for every LeetCode problem a member solved (counted by the bot).
// The unique index (discordId + slug) makes sure a problem gives XP only ONCE.
// ============================================================
const { Schema, model } = require('mongoose');

const solveSchema = new Schema(
  {
    discordId: { type: String, required: true },
    slug: { type: String, required: true },       // titleSlug, e.g. "two-sum"
    title: { type: String, required: true },
    frontendId: { type: String, default: '' },    // problem number
    difficulty: { type: String, required: true }, // Easy | Medium | Hard
    tags: { type: [String], default: [] },
    solvedAt: { type: Date, required: true },     // time of the accepted submission
    dateKey: { type: String, required: true },    // the IST day of solvedAt (for streaks and weekly counts)
    xp: { type: Number, default: 0 },             // XP given for it (0 if the daily cap was reached)
  },
  { timestamps: true }
);

solveSchema.index({ discordId: 1, slug: 1 }, { unique: true });
solveSchema.index({ dateKey: 1 });

module.exports = model('LeetCodeSolve', solveSchema);
