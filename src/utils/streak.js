// ============================================================
// streak.js  -  Streak ka poora logic yahan hai.
// ============================================================
const { getDateKey, shiftDateKey } = require('./dates');

// Check-in ke baad nayi streak kya hogi?
function calculateNewStreak(user, todayKey) {
  const yesterdayKey = shiftDateKey(todayKey, -1);

  if (user.lastCheckInDate === todayKey) return user.currentStreak;      // aaj pehle hi ho chuka
  if (user.lastCheckInDate === yesterdayKey) return user.currentStreak + 1; // kal kiya tha -> streak badhi
  return 1;                                                              // gap aaya -> naye sire se
}

// Dikhane ke liye streak: agar kal aur aaj dono miss hue, toh streak toot chuki hai (0)
function getActiveStreak(user) {
  if (!user.lastCheckInDate) return 0;
  const today = getDateKey();
  const yesterday = shiftDateKey(today, -1);
  const alive = user.lastCheckInDate === today || user.lastCheckInDate === yesterday;
  return alive ? user.currentStreak : 0;
}

// "Last check-in" ko padhne layak text mein badalta hai
function describeLastCheckIn(key) {
  if (!key) return 'Abhi tak nahi';
  const today = getDateKey();
  if (key === today) return 'Aaj';
  if (key === shiftDateKey(today, -1)) return 'Kal';
  return key;
}

module.exports = { calculateNewStreak, getActiveStreak, describeLastCheckIn };
