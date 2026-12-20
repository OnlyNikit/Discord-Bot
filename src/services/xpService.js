// ============================================================
// xpService.js  -  The ONE way XP is given. Every place (check-in, goal, challenge, quiz)
// uses these functions, so the numbers always stay correct.
//
// items = [{ amount: 10, reason: 'Daily check-in', source: 'checkin', ref? }, ...]
// ============================================================
const User = require('../models/User');
const XPLog = require('../models/XPLog');
const { getDateKey } = require('../utils/dates');
const { getLevelInfo } = require('../utils/levels');

async function awardXP(discordId, items, dateKey = getDateKey()) {
  const valid = items.filter((i) => i.amount > 0);
  const total = valid.reduce((sum, i) => sum + i.amount, 0);

  if (total === 0) {
    const u = await User.findOne({ discordId }).lean();
    const xp = (u && u.xp) || 0;
    return { total: 0, xp, level: getLevelInfo(xp).level, leveledUp: false };
  }

  // 1) A record for every XP given
  await XPLog.insertMany(
    valid.map((i) => ({
      discordId, amount: i.amount, reason: i.reason, source: i.source, dateKey, ref: i.ref || null,
    }))
  );

  // 2) The user's total XP (an atomic $inc - stays correct even if two updates happen together)
  const quizTotal = valid.filter((i) => i.source === 'quiz').reduce((s, i) => s + i.amount, 0);
  const lcTotal = valid.filter((i) => i.source === 'leetcode').reduce((s, i) => s + i.amount, 0);
  const user = await User.findOneAndUpdate(
    { discordId },
    { $inc: { xp: total, quizPoints: quizTotal, lcPoints: lcTotal } },
    { new: true }
  );

  const oldLevel = getLevelInfo(user.xp - total).level;
  const newLevel = getLevelInfo(user.xp).level;
  return { total, xp: user.xp, level: newLevel, leveledUp: newLevel > oldLevel };
}

// Used to take back XP that was given by mistake. XP never goes below 0.
async function deductXP(discordId, amount, reason, ref = null, dateKey = getDateKey()) {
  const user = await User.findOne({ discordId }).lean();
  const current = (user && user.xp) || 0;
  const removed = Math.min(amount, current);

  if (removed <= 0) return { removed: 0, xp: current, level: getLevelInfo(current).level };

  // A negative entry goes into the XPLog, so weekly/monthly XP also stays correct
  await XPLog.create({ discordId, amount: -removed, reason, source: 'manual', dateKey, ref });
  const updated = await User.findOneAndUpdate({ discordId }, { $inc: { xp: -removed } }, { new: true });
  return { removed, xp: updated.xp, level: getLevelInfo(updated.xp).level };
}

module.exports = { awardXP, deductXP };
