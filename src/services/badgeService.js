// ============================================================
// badgeService.js  -  Check karta hai ki user ne koi naya badge kamaya ya nahi.
// Har check-in, goal, challenge aur quiz ke baad chalta hai.
// ============================================================
const User = require('../models/User');
const Goal = require('../models/Goal');
const ChallengeEntry = require('../models/ChallengeEntry');
const QuizAttempt = require('../models/QuizAttempt');
const BADGES = require('../data/badges');

async function checkBadges(discordId) {
  const user = await User.findOne({ discordId }).lean();
  if (!user) return [];

  const has = new Set(user.badges || []);
  const earned = [];
  const test = (id, condition) => { if (condition && !has.has(id)) earned.push(id); };

  // Check-in / streak badges
  test('beginner', (user.totalCheckIns || 0) >= 1);
  test('consistent', (user.longestStreak || 0) >= 7);
  test('dedicated', (user.longestStreak || 0) >= 30);

  // Challenge & project badges
  const challengesDone = await ChallengeEntry.countDocuments({ discordId, completed: true });
  test('champion', challengesDone >= 5);
  const projectsDone = await Goal.countDocuments({ discordId, type: 'project', status: 'completed' });
  test('builder', projectsDone >= 1);

  // Quiz badges
  const attempts = await QuizAttempt.find({ discordId }).select('domain total correct quizPoints').lean();
  test('quiz_starter', attempts.length >= 1);

  const totalQ = attempts.reduce((s, a) => s + a.total, 0);
  const totalC = attempts.reduce((s, a) => s + a.correct, 0);
  test('sharp_mind', attempts.length >= 10 && totalQ > 0 && totalC / totalQ >= 0.8);

  const byDomain = {};
  for (const a of attempts) byDomain[a.domain] = (byDomain[a.domain] || 0) + (a.quizPoints || 0);
  test('domain_master', Object.values(byDomain).some((p) => p >= 100));

  if (earned.length > 0) {
    await User.updateOne({ discordId }, { $addToSet: { badges: { $each: earned } } });
  }
  return earned.map((id) => BADGES.find((b) => b.id === id)).filter(Boolean);
}

module.exports = { checkBadges };
