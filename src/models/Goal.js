// Goal.js - Student ke personal goals (learning ya project).
const { Schema, model } = require('mongoose');

const goalSchema = new Schema(
  {
    discordId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    type: { type: String, enum: ['learning', 'project'], default: 'learning' },
    targetCount: { type: Number, required: true }, // kitne topics/steps
    progress: { type: Number, default: 0 },
    startDate: { type: String, required: true },   // dateKey
    endDate: { type: String, required: true },     // dateKey
    status: { type: String, enum: ['active', 'completed', 'expired'], default: 'active' },
    lastUpdateDate: { type: String, default: null }, // din mein ek hi update
    completedAt: Date,
  },
  { timestamps: true }
);

module.exports = model('Goal', goalSchema);
