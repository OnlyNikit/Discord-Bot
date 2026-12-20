// ============================================================
// dates.js  -  Helper functions for dates.
// We keep a date as a "YYYY-MM-DD" text (a dateKey),
// because that is the easiest form for streaks and leaderboards.
// ============================================================
const { timezone } = require('../config');

// Today's dateKey (in IST). Example: "2026-12-15"
function getDateKey(date = new Date()) {
  // The 'en-CA' locale always gives the YYYY-MM-DD format
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(date);
}

// The dateKey that is N days later (+) or earlier (-)
function shiftDateKey(key, days) {
  const d = new Date(key + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// The 7 days of this week (Monday to Sunday). weeksAgo=1 means last week.
function getWeekKeys(weeksAgo = 0) {
  const today = getDateKey();
  const d = new Date(today + 'T00:00:00Z');
  const dayIndex = (d.getUTCDay() + 6) % 7; // Monday = 0 ... Sunday = 6
  const monday = shiftDateKey(today, -dayIndex - weeksAgo * 7);
  return Array.from({ length: 7 }, (_, i) => shiftDateKey(monday, i));
}

// This month's prefix. Example: "2026-12"
function getMonthPrefix() {
  return getDateKey().slice(0, 7);
}

module.exports = { getDateKey, shiftDateKey, getWeekKeys, getMonthPrefix };
