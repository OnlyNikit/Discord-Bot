// ============================================================
// xpService.js  -  XP dene ka EK hi tareeka. Har jagah (checkin, goal, challenge, quiz)
// yahi function use hota hai, taaki hisaab hamesha sahi rahe.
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

  // 1) Har XP ka record
  await XPLog.insertMany(
    valid.map((i) => ({
      discordId, amount: i.amount, reason: i.reason, source: i.source, dateKey, ref: i.ref || null,
    }))
  );

  // 2) User ka total XP (atomic $inc - ek saath do updates mein bhi galat nahi hota)
  const quizTotal = valid.filter((i) => i.source === 'quiz').reduce((s, i) => s + i.amount, 0);
  const user = await User.findOneAndUpdate(
    { discordId },
    { $inc: { xp: total, quizPoints: quizTotal } },
    { new: true }
  );

  const oldLevel = getLevelInfo(user.xp - total).level;
  const newLevel = getLevelInfo(user.xp).level;
  return { total, xp: user.xp, level: newLevel, leveledUp: newLevel > oldLevel };
}

module.exports = { awardXP };
