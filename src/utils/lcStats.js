// ============================================================
// lcStats.js  -  Small LeetCode helpers used by /leetcode, /leaderboard, /rank, /profile and badges.
// ============================================================
const LeetCodeSolve = require('../models/LeetCodeSolve');
const { getDateKey, shiftDateKey } = require('./dates');

// The current LeetCode streak from a list of "YYYY-MM-DD" days.
// It is alive if you solved something today or yesterday.
function streakFromKeys(keys) {
  const set = new Set(keys);
  const today = getDateKey();
  let day = set.has(today) ? today : shiftDateKey(today, -1);
  let streak = 0;
  while (set.has(day)) {
    streak += 1;
    day = shiftDateKey(day, -1);
  }
  return streak;
}

// Map of discordId -> LeetCode streak. ids = undefined means everyone.
async function getLcStreaks(ids) {
  const match = ids ? { discordId: { $in: ids } } : {};
  const rows = await LeetCodeSolve.aggregate([
    { $match: match },
    { $group: { _id: '$discordId', days: { $addToSet: '$dateKey' } } },
  ]);
  return new Map(rows.map((r) => [r._id, streakFromKeys(r.days)]));
}

async function getLcStreak(discordId) {
  const map = await getLcStreaks([discordId]);
  return map.get(discordId) || 0;
}

// Total solved through the bot (Easy + Medium + Hard)
const lcSolved = (u) => (u.lcEasy || 0) + (u.lcMedium || 0) + (u.lcHard || 0);

module.exports = { streakFromKeys, getLcStreaks, getLcStreak, lcSolved };
