// ============================================================
// CheckIn.js  -  One record for every daily check-in.
// ============================================================
const { Schema, model } = require('mongoose');

const checkInSchema = new Schema(
  {
    discordId: { type: String, required: true },
    dateKey: { type: String, required: true }, // "2026-12-15" (which day it was)
    track: { type: String, required: true },
    topic: { type: String, required: true },
    hours: { type: Number, required: true },
    learned: { type: String, required: true }, // "What I learned"
    proof: { type: String, default: null },    // optional link
  },
  { timestamps: true } // createdAt is added automatically
);

// One person can check in only once per day.
// This is the safest way to stop duplicates, because the database enforces it.
checkInSchema.index({ discordId: 1, dateKey: 1 }, { unique: true });

module.exports = model('CheckIn', checkInSchema);
