// ============================================================
// LeetCodeDaily.js  -  The question suggested to a member for one day (/leetcode daily).
// One per member per day, so the same question stays all day and a new one comes the next day.
// "shown" remembers every question already suggested, so nothing is repeated.
// ============================================================
const { Schema, model } = require('mongoose');

const dailySchema = new Schema(
  {
    discordId: { type: String, required: true },
    dateKey: { type: String, required: true },
    slug: { type: String, required: true },
    title: { type: String, required: true },
    frontendId: { type: String, default: '' },
    difficulty: { type: String, required: true },
    topic: { type: String, default: 'Any' },
    acRate: { type: Number, default: 0 },
    rerolls: { type: Number, default: 0 },
    shown: { type: [String], default: [] },
    solved: { type: Boolean, default: false },
  },
  { timestamps: true }
);

dailySchema.index({ discordId: 1, dateKey: 1 }, { unique: true });

module.exports = model('LeetCodeDaily', dailySchema);
