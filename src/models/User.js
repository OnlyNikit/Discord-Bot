// ============================================================
// User.js  -  Har member ka ek document (profile + stats).
// ============================================================
const { Schema, model } = require('mongoose');

const userSchema = new Schema(
  {
    discordId: { type: String, required: true, unique: true }, // Discord user ID
    username: String,
    joinedAt: { type: Date, default: Date.now }, // Join date

    track: { type: String, default: 'Not set' }, // Last chuna hua learning track

    currentStreak: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    totalCheckIns: { type: Number, default: 0 },
    totalHours: { type: Number, default: 0 },

    // Last check-in ki date, "YYYY-MM-DD" text format mein.
    // Streak isi se calculate hoti hai.
    lastCheckInDate: { type: String, default: null },
  },
  { timestamps: true }
);

module.exports = model('User', userSchema);
