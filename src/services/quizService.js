// ============================================================
// quizService.js  -  Quiz ka logic: sawal chunna, shuffle, reward nikalna.
// ============================================================
const { Types } = require('mongoose');
const Question = require('../models/Question');
const QuizAttempt = require('../models/QuizAttempt');
const XPLog = require('../models/XPLog');
const { quiz } = require('../config');
const { getDateKey } = require('../utils/dates');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Un sawalon ki IDs jo user pehle sahi kar chuka hai (inpe dobara points nahi milte)
async function getCorrectIds(discordId) {
  const ids = await QuizAttempt.find({ discordId }).distinct('correctIds');
  return new Set(ids.map(String));
}

// Random sawal chuno. Pehle wo jo user ne abhi tak sahi nahi kiye, kam pade toh purane bhi.
async function pickQuestions({ domain, topic, count, discordId }) {
  const match = { status: 'approved', domain };
  if (topic) match.topic = new RegExp('^' + escapeRegex(topic) + '$', 'i');

  const doneIds = await getCorrectIds(discordId);
  const doneObjIds = [...doneIds];

  let fresh = await Question.aggregate([
    { $match: { ...match, _id: { $nin: doneObjIds.map((id) => new Types.ObjectId(id)) } } },
    { $sample: { size: count } },
  ]);

  if (fresh.length < count) {
    const have = new Set(fresh.map((q) => String(q._id)));
    const old = await Question.aggregate([{ $match: match }, { $sample: { size: count * 2 } }]);
    for (const q of old) {
      if (fresh.length >= count) break;
      if (!have.has(String(q._id))) fresh.push(q);
    }
  }
  return fresh.slice(0, count);
}

// Options ko shuffle karo aur sahi jawab ka naya index yaad rakho
function prepareQuestion(q) {
  const opts = q.options.map((text, i) => ({ text, isCorrect: i === q.correctIndex }));
  for (let i = opts.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [opts[i], opts[j]] = [opts[j], opts[i]];
  }
  return {
    id: q._id,
    question: q.question,
    difficulty: q.difficulty,
    topic: q.topic,
    explanation: q.explanation,
    options: opts.map((o) => o.text),
    correctIndex: opts.findIndex((o) => o.isCorrect),
  };
}

// Aaj quiz se kitna XP mil chuka hai
async function getQuizXpToday(discordId) {
  const res = await XPLog.aggregate([
    { $match: { discordId, source: 'quiz', dateKey: getDateKey() } },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  return res.length ? res[0].total : 0;
}

// results = [{ id, difficulty, correct }]
function calculateReward({ results, completed, alreadyCorrect, xpToday }) {
  const total = results.length;
  const newCorrect = results.filter((r) => r.correct && !alreadyCorrect.has(String(r.id)));
  const correctCount = results.filter((r) => r.correct).length;

  let raw = newCorrect.reduce((sum, r) => sum + (quiz.perCorrect[r.difficulty] || 1), 0);
  const learnedSomething = newCorrect.length > 0;

  if (completed && learnedSomething) raw += quiz.completeBonus;

  const perfect = completed && total >= 3 && correctCount === total && newCorrect.length >= Math.ceil(total / 2);
  if (perfect) raw += quiz.perfectBonus;

  const room = Math.max(0, quiz.dailyXpCap - xpToday);
  const awarded = Math.min(raw, room);

  return { raw, awarded, capped: awarded < raw, perfect, newCorrectCount: newCorrect.length, correctCount };
}

module.exports = { pickQuestions, prepareQuestion, getCorrectIds, getQuizXpToday, calculateReward };
