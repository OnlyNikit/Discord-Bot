// ============================================================
// XPLog.js  -  XP ka hisaab-kitaab: kisko, kitna, kyun, kis din.
// Isse weekly/monthly XP aur "aaj quiz se kitna XP mila" nikalte hain.
// ============================================================
const { Schema, model } = require('mongoose');

const xpLogSchema = new Schema(
  {
    discordId: { type: String, required: true },
    amount: { type: Number, required: true },
    reason: { type: String, required: true },
    source: { type: String, required: true }, // checkin | streak | goal | challenge | quiz | manual
    dateKey: { type: String, required: true },
    ref: { type: String, default: null },
  },
  { timestamps: true }
);

xpLogSchema.index({ discordId: 1, dateKey: 1 });
xpLogSchema.index({ dateKey: 1, source: 1 });

module.exports = model('XPLog', xpLogSchema);
