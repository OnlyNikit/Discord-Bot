// ============================================================
// CheckIn.js  -  Har daily check-in ka ek record.
// ============================================================
const { Schema, model } = require('mongoose');

const checkInSchema = new Schema(
  {
    discordId: { type: String, required: true },
    dateKey: { type: String, required: true }, // "2026-12-15" (din ki pehchaan)
    track: { type: String, required: true },
    topic: { type: String, required: true },
    hours: { type: Number, required: true },
    learned: { type: String, required: true }, // "Kya seekha"
    proof: { type: String, default: null },    // Optional link
  },
  { timestamps: true } // createdAt khud ban jaata hai
);

// Ek user ka ek din mein sirf ek check-in ho sakta hai.
// Database level pe duplicate rokne ka pakka tarika.
checkInSchema.index({ discordId: 1, dateKey: 1 }, { unique: true });

module.exports = model('CheckIn', checkInSchema);
