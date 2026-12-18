// QuizAttempt.js - Har quiz attempt ka record.
const { Schema, model } = require('mongoose');

const attemptSchema = new Schema(
  {
    discordId: { type: String, required: true, index: true },
    domain: { type: String, required: true },
    topic: { type: String, default: 'Mixed' },
    total: { type: Number, required: true },
    correct: { type: Number, required: true },
    quizPoints: { type: Number, default: 0 }, // is attempt se mila XP (cap ke baad)
    dateKey: { type: String, required: true },
    questionIds: { type: [Schema.Types.ObjectId], default: [] },
    correctIds: { type: [Schema.Types.ObjectId], default: [] }, // sahi kiye hue sawal (dobara points nahi)
  },
  { timestamps: true }
);

module.exports = model('QuizAttempt', attemptSchema);
