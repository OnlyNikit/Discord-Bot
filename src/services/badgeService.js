// ============================================================
// badgeService.js  -  Checks whether the user has earned a new badge.
// It runs after every check-in, goal, challenge and quiz.
// ============================================================
const User = require('../models/User');
const Goal = require('../models/Goal');
const ChallengeEntry = require('../models/ChallengeEntry');
const QuizAttempt = require('../models/QuizAttempt');
const BADGES = require('../data/badges');
const { getLcStreak, lcSolved } = require('../utils/lcStats');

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

  // Challenge and project badges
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

  // LeetCode badges
  const solvedLc = lcSolved(user);
  test('lc_starter', solvedLc >= 1);
  test('lc_solver', solvedLc >= 50);
  test('lc_hard', (user.lcHard || 0) >= 1);
  if (solvedLc >= 7 && !has.has('lc_streak')) test('lc_streak', (await getLcStreak(discordId)) >= 7);

  if (earned.length > 0) {
    await User.updateOne({ discordId }, { $addToSet: { badges: { $each: earned } } });
  }
  return earned.map((id) => BADGES.find((b) => b.id === id)).filter(Boolean);
}

module.exports = { checkBadges };
