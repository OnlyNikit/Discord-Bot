// ============================================================
// streak.js  -  All the streak logic is here.
// ============================================================
const { getDateKey, shiftDateKey } = require('./dates');

// What will the streak be after this check-in?
function calculateNewStreak(user, todayKey) {
  const yesterdayKey = shiftDateKey(todayKey, -1);

  if (user.lastCheckInDate === todayKey) return user.currentStreak;      // already done today
  if (user.lastCheckInDate === yesterdayKey) return user.currentStreak + 1; // checked in yesterday -> streak grows
  return 1;                                                              // there was a gap -> start again
}

// The streak to show: if both yesterday and today were missed, the streak is broken (0)
function getActiveStreak(user) {
  if (!user.lastCheckInDate) return 0;
  const today = getDateKey();
  const yesterday = shiftDateKey(today, -1);
  const alive = user.lastCheckInDate === today || user.lastCheckInDate === yesterday;
  return alive ? user.currentStreak : 0;
}

// Turns the "last check-in" into readable text
function describeLastCheckIn(key) {
  if (!key) return 'Not yet';
  const today = getDateKey();
  if (key === today) return 'Today';
  if (key === shiftDateKey(today, -1)) return 'Yesterday';
  return key;
}

module.exports = { calculateNewStreak, getActiveStreak, describeLastCheckIn };
