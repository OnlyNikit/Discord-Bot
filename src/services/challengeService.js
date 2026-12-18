// ============================================================
// challengeService.js  -  Check-in karte hi joined challenges ka progress badhata hai.
// ============================================================
const Challenge = require('../models/Challenge');
const ChallengeEntry = require('../models/ChallengeEntry');

// Return: { progress: [{ challenge, count }], completed: [challenge, ...] }
async function applyCheckInToChallenges(discordId, track, dateKey) {
  // Aaj chal rahe challenges jo is track se match karte hain
  const challenges = await Challenge.find({
    active: true,
    startDate: { $lte: dateKey },
    endDate: { $gte: dateKey },
    $or: [{ track: 'Any' }, { track }],
  });

  const progress = [];
  const completed = [];

  for (const challenge of challenges) {
    // Sirf wo jo user ne join kiye hain aur abhi complete nahi hue
    const entry = await ChallengeEntry.findOneAndUpdate(
      { challengeId: challenge._id, discordId, completed: false },
      { $addToSet: { days: dateKey } },
      { new: true }
    );
    if (!entry) continue;

    if (entry.days.length >= challenge.targetDays) {
      // completed:false filter se double XP nahi milega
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
