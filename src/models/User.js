// ============================================================
// User.js  -  Har member ka ek document (profile + stats + XP).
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
    totalHours: { type: Number, default: 0 }, // "Reported Hours" - verified nahi, sirf info ke liye
    lastCheckInDate: { type: String, default: null }, // "YYYY-MM-DD"

    xp: { type: Number, default: 0 },          // total XP (level isi se nikalta hai)
    quizPoints: { type: Number, default: 0 },  // quiz se mila XP (quiz leaderboard ke liye)
    badges: { type: [String], default: [] },   // badge ids
  },
  { timestamps: true }
);

module.exports = model('User', userSchema);
