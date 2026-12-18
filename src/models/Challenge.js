// Challenge.js - Admin ke banaye community challenges (jaise "7-Day Python Challenge").
const { Schema, model } = require('mongoose');

const challengeSchema = new Schema(
  {
    name: { type: String, required: true },
    description: { type: String, default: '' },
    track: { type: String, default: 'Any' },        // 'Any' ya koi ek track
    targetDays: { type: Number, required: true },   // kitne din check-in karna hai
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },      // is date tak complete karna hoga
    active: { type: Boolean, default: true },
    createdBy: String,
  },
  { timestamps: true }
);

module.exports = model('Challenge', challengeSchema);
