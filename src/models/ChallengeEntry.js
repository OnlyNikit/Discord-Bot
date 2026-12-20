// ChallengeEntry.js - Which member joined which challenge, and how far they are.
const { Schema, model } = require('mongoose');

const entrySchema = new Schema(
  {
    challengeId: { type: Schema.Types.ObjectId, ref: 'Challenge', required: true },
    discordId: { type: String, required: true },
    days: { type: [String], default: [] }, // the days whose check-ins counted
    completed: { type: Boolean, default: false },
    completedAt: Date,
  },
  { timestamps: true }
);

entrySchema.index({ challengeId: 1, discordId: 1 }, { unique: true });

module.exports = model('ChallengeEntry', entrySchema);
