// ChallengeEntry.js - Kaun se member ne kaun sa challenge join kiya aur kitna progress hua.
const { Schema, model } = require('mongoose');

const entrySchema = new Schema(
  {
    challengeId: { type: Schema.Types.ObjectId, ref: 'Challenge', required: true },
    discordId: { type: String, required: true },
    days: { type: [String], default: [] }, // jin dinon ka check-in count hua
    completed: { type: Boolean, default: false },
    completedAt: Date,
  },
  { timestamps: true }
);

entrySchema.index({ challengeId: 1, discordId: 1 }, { unique: true });

module.exports = model('ChallengeEntry', entrySchema);
