// ============================================================
// levels.js  -  XP se level nikalna. Level database mein save nahi hota,
// hamesha total XP se calculate hota hai (config.js ke levels se).
// ============================================================
const { levels, levelStep } = require('../config');

function getLevelInfo(xp = 0) {
  const last = levels.length - 1;
  let level, floor, next;

  if (xp >= levels[last]) {
    // Table khatam: har levelStep XP pe ek naya level
    const extra = Math.floor((xp - levels[last]) / levelStep);
    level = levels.length + extra;
    floor = levels[last] + extra * levelStep;
    next = floor + levelStep;
  } else {
    let i = 0;
    while (xp >= levels[i + 1]) i++;
    level = i + 1;
    floor = levels[i];
    next = levels[i + 1];
  }

  return { level, floor, next, into: xp - floor, needed: next - floor };
}

// Progress bar: ▰▰▰▱▱▱▱▱▱▱
function progressBar(into, needed, size = 10) {
  const filled = Math.max(0, Math.min(size, Math.round((into / needed) * size)));
  return '▰'.repeat(filled) + '▱'.repeat(size - filled);
}

module.exports = { getLevelInfo, progressBar };
