// QuizAttempt.js - A record of every quiz attempt.
const { Schema, model } = require('mongoose');

const attemptSchema = new Schema(
  {
    discordId: { type: String, required: true, index: true },
    domain: { type: String, required: true },
    topic: { type: String, default: 'Mixed' },
    total: { type: Number, required: true },
    correct: { type: Number, required: true },
    quizPoints: { type: Number, default: 0 }, // XP earned from this attempt (after the daily cap)
    dateKey: { type: String, required: true },
    questionIds: { type: [Schema.Types.ObjectId], default: [] },
    correctIds: { type: [Schema.Types.ObjectId], default: [] }, // questions answered correctly (no XP again)
  },
  { timestamps: true }
);

module.exports = model('QuizAttempt', attemptSchema);
