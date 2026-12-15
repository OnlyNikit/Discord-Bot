// ============================================================
// dates.js  -  Date se jude helper functions.
// Hum date ko "YYYY-MM-DD" text (dateKey) ke roop mein rakhte hain,
// kyunki streak aur leaderboard ke liye ye sabse aasaan hai.
// ============================================================
const { timezone } = require('../config');

// Aaj ki dateKey (IST ke hisaab se). Example: "2026-12-15"
function getDateKey(date = new Date()) {
  // 'en-CA' locale hamesha YYYY-MM-DD format deta hai
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(date);
}

// Kisi dateKey se N din aage (+) ya peeche (-) ki dateKey
function shiftDateKey(key, days) {
  const d = new Date(key + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Is hafte ke 7 din (Monday se Sunday). weeksAgo=1 matlab pichla hafta.
function getWeekKeys(weeksAgo = 0) {
  const today = getDateKey();
  const d = new Date(today + 'T00:00:00Z');
  const dayIndex = (d.getUTCDay() + 6) % 7; // Monday = 0 ... Sunday = 6
  const monday = shiftDateKey(today, -dayIndex - weeksAgo * 7);
  return Array.from({ length: 7 }, (_, i) => shiftDateKey(monday, i));
}

// Is mahine ka prefix. Example: "2026-12"
function getMonthPrefix() {
  return getDateKey().slice(0, 7);
}

module.exports = { getDateKey, shiftDateKey, getWeekKeys, getMonthPrefix };
