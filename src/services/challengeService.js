// ============================================================
// challengeService.js  -  On every check-in, moves the progress of the challenges the user joined.
// ============================================================
const Challenge = require('../models/Challenge');
const ChallengeEntry = require('../models/ChallengeEntry');

// Returns: { progress: [{ challenge, count }], completed: [challenge, ...] }
async function applyCheckInToChallenges(discordId, track, dateKey) {
  // Challenges running today that match this track
  const challenges = await Challenge.find({
    active: true,
    startDate: { $lte: dateKey },
    endDate: { $gte: dateKey },
    $or: [{ track: 'Any' }, { track }],
  });

  const progress = [];
  const completed = [];

  for (const challenge of challenges) {
    // Only the ones the user joined and has not completed yet
    const entry = await ChallengeEntry.findOneAndUpdate(
      { challengeId: challenge._id, discordId, completed: false },
      { $addToSet: { days: dateKey } },
      { new: true }
    );
    if (!entry) continue;

    if (entry.days.length >= challenge.targetDays) {
      // The completed:false filter makes sure XP is not given twice
      const done = await ChallengeEntry.findOneAndUpdate(
        { _id: entry._id, completed: false },
        { completed: true, completedAt: new Date() }
      );
      if (done) completed.push(challenge);
    }
    progress.push({ challenge, count: Math.min(entry.days.length, challenge.targetDays) });
  }

  return { progress, completed };
}

module.exports = { applyCheckInToChallenges };
