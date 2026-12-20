// ============================================================
// XPLog.js  -  The XP ledger: who got how much, why, and on which day.
// It is used to work out weekly/monthly XP and "how much quiz XP did I get today".
// ============================================================
const { Schema, model } = require('mongoose');

const xpLogSchema = new Schema(
  {
    discordId: { type: String, required: true },
    amount: { type: Number, required: true },
    reason: { type: String, required: true },
    source: { type: String, required: true }, // checkin | streak | goal | challenge | quiz | leetcode | manual
    dateKey: { type: String, required: true },
    ref: { type: String, default: null },
  },
  { timestamps: true }
);

xpLogSchema.index({ discordId: 1, dateKey: 1 });
xpLogSchema.index({ dateKey: 1, source: 1 });

module.exports = model('XPLog', xpLogSchema);
