// Challenge.js - Community challenges created by admins (like "7-Day Python Challenge").
const { Schema, model } = require('mongoose');

const challengeSchema = new Schema(
  {
    name: { type: String, required: true },
    description: { type: String, default: '' },
    track: { type: String, default: 'Any' },        // 'Any' or one track
    targetDays: { type: Number, required: true },   // how many days of check-ins are needed
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },      // it must be completed by this date
    active: { type: Boolean, default: true },
    createdBy: String,
  },
  { timestamps: true }
);

module.exports = model('Challenge', challengeSchema);
