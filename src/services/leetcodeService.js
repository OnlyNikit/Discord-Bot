// ============================================================
// leetcodeService.js  -  Everything about LeetCode:
//   1) talking to LeetCode's public GraphQL API (no password or login needed)
//   2) linking + verifying a LeetCode account
//   3) syncing solved problems -> XP, badges, daily bonus
//   4) picking the daily question from the member's own topics
//
// LeetCode has no official public API. This uses the same public endpoint the website uses.
// If LeetCode changes it, only this one file needs a fix.
// ============================================================
const crypto = require('crypto');
const config = require('../config');
const User = require('../models/User');
const XPLog = require('../models/XPLog');
const LeetCodeSolve = require('../models/LeetCodeSolve');
const LeetCodeDaily = require('../models/LeetCodeDaily');
const { getDateKey } = require('../utils/dates');
const { awardXP } = require('./xpService');
const { checkBadges } = require('./badgeService');

const lc = config.leetcode;

// An error whose message is safe to show to the member
class LeetCodeError extends Error {}

// ---------------------------------------------------------------
// 1) The API
// ---------------------------------------------------------------
async function gql(query, variables = {}) {
  let res;
  try {
    res = await fetch(lc.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Referer: 'https://leetcode.com',
        'User-Agent': 'Mozilla/5.0 (compatible; CodeMateBot/1.0)',
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(12000),
    });
  } catch (err) {
    console.error('LeetCode API error:', err.message);
    throw new LeetCodeError('LeetCode did not answer in time. Please try again in a minute.');
  }
  if (res.status === 429) throw new LeetCodeError('LeetCode says "too many requests". Please wait a minute and try again.');
  if (!res.ok) {
    console.error('LeetCode API status:', res.status);
    throw new LeetCodeError(`LeetCode returned an error (HTTP ${res.status}). Please try again later.`);
  }
  const json = await res.json().catch(() => null);
  if (!json || (!json.data && json.errors)) {
    console.error('LeetCode API errors:', JSON.stringify(json && json.errors));
    throw new LeetCodeError('LeetCode could not answer this request. Check the username and try again.');
  }
  return json.data;
}

const PROFILE_QUERY = `
query ($username: String!, $limit: Int!) {
  matchedUser(username: $username) {
    username
    profile { aboutMe ranking }
    submitStatsGlobal { acSubmissionNum { difficulty count } }
  }
  recentAcSubmissionList(username: $username, limit: $limit) { title titleSlug timestamp }
}`;

const QUESTION_QUERY = `
query ($titleSlug: String!) {
  question(titleSlug: $titleSlug) {
    questionFrontendId title titleSlug difficulty isPaidOnly topicTags { name slug }
  }
}`;

const LIST_QUERY = `
query ($categorySlug: String, $limit: Int, $skip: Int, $filters: QuestionListFilterInput) {
  problemsetQuestionList: questionList(categorySlug: $categorySlug, limit: $limit, skip: $skip, filters: $filters) {
    total: totalNum
    questions: data { frontendQuestionId: questionFrontendId title titleSlug difficulty acRate paidOnly: isPaidOnly topicTags { name slug } }
  }
}`;

// Public profile + the latest accepted submissions. Returns null if the user does not exist.
async function fetchProfile(username) {
  const data = await gql(PROFILE_QUERY, { username, limit: 20 });
  const u = data.matchedUser;
  if (!u) return null;
  const nums = {};
  for (const r of (u.submitStatsGlobal && u.submitStatsGlobal.acSubmissionNum) || []) nums[r.difficulty] = r.count;
  return {
    username: u.username,
    aboutMe: (u.profile && u.profile.aboutMe) || '',
    ranking: (u.profile && u.profile.ranking) || 0,
    totals: { all: nums.All || 0, easy: nums.Easy || 0, medium: nums.Medium || 0, hard: nums.Hard || 0 },
    recent: data.recentAcSubmissionList || [],
  };
}

const questionCache = new Map(); // slug -> details (difficulty never changes)
async function fetchQuestion(slug) {
  if (questionCache.has(slug)) return questionCache.get(slug);
  const data = await gql(QUESTION_QUERY, { titleSlug: slug });
  const q = data.question;
  if (!q) return null;
  const info = {
    slug: q.titleSlug, title: q.title, frontendId: String(q.questionFrontendId || ''),
    difficulty: q.difficulty, paidOnly: !!q.isPaidOnly, tags: (q.topicTags || []).map((t) => t.slug),
  };
  questionCache.set(slug, info);
  return info;
}

// ---------------------------------------------------------------
// 2) Linking + verification (so nobody can claim someone else's account)
// ---------------------------------------------------------------
const IMPORT_DATE_KEY = '1970-01-01';
const USERNAME_RE = /^[A-Za-z0-9_-]{1,40}$/;

// Step 1 of /leetcode link: check the account exists and give a code
async function startLink(user, rawName) {
  const name = rawName.trim().replace(/^https?:\/\/leetcode\.com\/(u\/)?/i, '').replace(/\/+$/, '');
  if (!USERNAME_RE.test(name)) throw new LeetCodeError('That does not look like a LeetCode username. Use only your username (for example `neal_wu`), not the full link.');

  const profile = await fetchProfile(name);
  if (!profile) throw new LeetCodeError(`No LeetCode account named **${name}** was found. Check the spelling.`);

  const taken = await User.findOne({ lcUsername: profile.username, discordId: { $ne: user.discordId } }).lean();
  if (taken) throw new LeetCodeError('This LeetCode account is already linked to another member.');

  const code = 'CodeMate-' + crypto.randomBytes(3).toString('hex').toUpperCase();
  await User.updateOne(
    { discordId: user.discordId },
    { $set: {
      lcPendingUsername: profile.username,
      lcVerifyCode: code,
      lcVerifyExpires: new Date(Date.now() + lc.verifyMinutes * 60000),
    } }
  );
  return { username: profile.username, code };
}

// Step 2 of /leetcode verify: the code must be in the "About me" (Summary) of the LeetCode profile
async function finishLink(user) {
  if (!user.lcPendingUsername || !user.lcVerifyCode) {
    throw new LeetCodeError('Start with `/leetcode link username:<your LeetCode username>` first.');
  }
  if (user.lcVerifyExpires && user.lcVerifyExpires < new Date()) {
    throw new LeetCodeError('The code has expired. Run `/leetcode link` again to get a new one.');
  }

  const profile = await fetchProfile(user.lcPendingUsername);
  if (!profile) throw new LeetCodeError('That LeetCode account could not be found any more.');
  if (!profile.aboutMe.includes(user.lcVerifyCode)) {
    throw new LeetCodeError(
      `I could not find the code **${user.lcVerifyCode}** in the Summary of your LeetCode profile.\n` +
      'Make sure you saved it (LeetCode → Edit Profile → Summary), then run `/leetcode verify` again. It can take a few seconds to show up.'
    );
  }

  const taken = await User.findOne({ lcUsername: profile.username, discordId: { $ne: user.discordId } }).lean();
  if (taken) throw new LeetCodeError('This LeetCode account is already linked to another member.');

  // Problems solved BEFORE linking: LeetCode only gives the totals per difficulty (not every problem),
  // so those totals are counted once, with the same XP per difficulty as new problems.
  // Only the part not counted before is added, so unlink + link again never gives double XP.
  const verifiedAt = new Date();
  const prev = user.lcImported || {};
  const delta = { easy: 0, medium: 0, hard: 0 };
  const set = {
    lcUsername: profile.username,
    lcVerifiedAt: verifiedAt,
    lcTotals: { ...profile.totals, ranking: profile.ranking },
  };
  const update = { $set: set, $unset: { lcPendingUsername: '', lcVerifyCode: '', lcVerifyExpires: '', lcLastSync: '' } };

  if (lc.importHistory) {
    for (const k of ['easy', 'medium', 'hard']) delta[k] = Math.max(0, profile.totals[k] - (prev[k] || 0));
    set.lcImportedAt = verifiedAt;
    set.lcImported = {
      easy: Math.max(prev.easy || 0, profile.totals.easy),
      medium: Math.max(prev.medium || 0, profile.totals.medium),
      hard: Math.max(prev.hard || 0, profile.totals.hard),
    };
    update.$inc = { lcEasy: delta.easy, lcMedium: delta.medium, lcHard: delta.hard };
  }
  await User.updateOne({ discordId: user.discordId }, update);

  const items = [];
  for (const [k, label] of [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']]) {
    if (delta[k] > 0) items.push({ amount: delta[k] * lc.xp[k], reason: `Imported ${delta[k]} ${label} LeetCode problems solved before linking`, source: 'leetcode', ref: 'import' });
  }
  // The old XP goes into total XP and level, but is dated far in the past so it does not
  // fill the weekly / daily leaderboards or the daily XP limit.
  const reward = items.length ? await awardXP(user.discordId, items, IMPORT_DATE_KEY) : null;
  const newBadges = items.length ? await checkBadges(user.discordId) : [];
  return { profile, imported: { ...delta, xp: reward ? reward.total : 0, reward, newBadges } };
}

// ---------------------------------------------------------------
// 3) Sync: new accepted problems -> XP
// ---------------------------------------------------------------
// New solves count from the moment you verified (older ones were already imported from your totals).
// If importing is switched off, solves from the start of the verify day count.
function sinceTime(user) {
  // After the old solves were imported, count exactly from the moment of verification.
  if (user.lcImportedAt && user.lcVerifiedAt) return user.lcVerifiedAt.getTime();
  const base = user.lcVerifiedAt || new Date();
  return new Date(getDateKey(base) + 'T00:00:00+05:30').getTime();
}

const EMOJI = { Easy: '🟢', Medium: '🟡', Hard: '🔴' };
const diffEmoji = (d) => EMOJI[d] || '⚪';

const syncing = new Set(); // discordIds that are syncing right now (stops double clicks)

async function syncUser(user) {
  if (!user.lcUsername) throw new LeetCodeError('Link your account first: `/leetcode link`.');

  const wait = lc.syncCooldownSeconds * 1000 - (Date.now() - (user.lcLastSync ? user.lcLastSync.getTime() : 0));
  if (wait > 0) throw new LeetCodeError(`Please wait ${Math.ceil(wait / 1000)} more second(s) before syncing again.`);
  if (syncing.has(user.discordId)) throw new LeetCodeError('A sync is already running. Please wait a moment.');
  syncing.add(user.discordId);

  try {
    const id = user.discordId;
    const profile = await fetchProfile(user.lcUsername);
    if (!profile) throw new LeetCodeError('Your linked LeetCode account could not be found. Did you rename it? Use `/leetcode unlink` and link again.');

    // 1) Which accepted problems are new? (earliest submission per problem, after the link day)
    const since = sinceTime(user);
    const firstSeen = new Map();
    for (const s of profile.recent) {
      const t = Number(s.timestamp) * 1000;
      if (!t || t < since) continue;
      if (!firstSeen.has(s.titleSlug) || firstSeen.get(s.titleSlug) > t) firstSeen.set(s.titleSlug, t);
    }
    const known = new Set((await LeetCodeSolve.find({ discordId: id, slug: { $in: [...firstSeen.keys()] } }).select('slug').lean()).map((s) => s.slug));
    const fresh = [...firstSeen.entries()].filter(([slug]) => !known.has(slug)).sort((a, b) => a[1] - b[1]);

    // 2) XP is limited per day
    const today = getDateKey();
    const usedRows = await XPLog.aggregate([
      { $match: { discordId: id, dateKey: today, source: 'leetcode', ref: { $ne: 'bonus' } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);
    let used = usedRows.length ? usedRows[0].total : 0;

    const items = [];
    const solved = [];
    const inc = { lcEasy: 0, lcMedium: 0, lcHard: 0 };

    for (const [slug, time] of fresh) {
      const q = await fetchQuestion(slug);
      if (!q) continue;
      if (!['Easy', 'Medium', 'Hard'].includes(q.difficulty)) continue;
      const key = q.difficulty.toLowerCase(); // easy | medium | hard

      let xp = lc.xp[key] || 0;
      if (used + xp > lc.dailyXpCap) xp = Math.max(0, lc.dailyXpCap - used);

      try {
        await LeetCodeSolve.create({
          discordId: id, slug, title: q.title, frontendId: q.frontendId, difficulty: q.difficulty,
          tags: q.tags, solvedAt: new Date(time), dateKey: getDateKey(new Date(time)), xp,
        });
      } catch (err) {
        if (err.code === 11000) continue; // already counted by a parallel sync
        throw err;
      }

      used += xp;
      inc['lc' + q.difficulty] += 1;
      solved.push({ slug, title: q.title, difficulty: q.difficulty, xp, frontendId: q.frontendId });
      if (xp > 0) items.push({ amount: xp, reason: `LeetCode ${q.difficulty}: ${q.title}`, source: 'leetcode', ref: slug });
    }

    // 3) Did they solve the question that /leetcode daily gave them?
    let dailyDone = null;
    if (solved.length) {
      dailyDone = await LeetCodeDaily.findOneAndUpdate(
        { discordId: id, slug: { $in: solved.map((s) => s.slug) }, solved: false },
        { $set: { solved: true } }
      );
      if (dailyDone) items.push({ amount: lc.dailyBonus, reason: `Daily LeetCode question: ${dailyDone.title}`, source: 'leetcode', ref: 'bonus' });
    }

    // 4) Save the counters, give XP, check badges
    const update = { $set: { lcLastSync: new Date(), lcTotals: { ...profile.totals, ranking: profile.ranking } } };
    const incOnly = Object.fromEntries(Object.entries(inc).filter(([, v]) => v > 0));
    if (Object.keys(incOnly).length) update.$inc = incOnly;
    await User.updateOne({ discordId: id }, update);

    const reward = items.length ? await awardXP(id, items, today) : null;
    const newBadges = solved.length ? await checkBadges(id) : [];

    return { solved, reward, dailyDone, newBadges, totals: profile.totals, capReached: used >= lc.dailyXpCap, checked: firstSeen.size };
  } finally {
    syncing.delete(user.discordId);
  }
}

// ---------------------------------------------------------------
// 4) The daily question (based on the member's own topics)
// ---------------------------------------------------------------
// A small seeded random generator: the same seed always gives the same numbers.
function seededRandom(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const dayNumber = (dateKey) => Math.floor(new Date(dateKey + 'T00:00:00Z').getTime() / 86400000);

// Which difficulty to suggest, from the member's setting (and their level when it is "auto")
function chooseDifficulty(user, rand) {
  const mode = user.lcDifficulty || 'auto';
  if (['easy', 'medium', 'hard'].includes(mode)) return mode.toUpperCase();
  if (mode === 'mix') {
    const r = rand();
    return r < 0.4 ? 'EASY' : r < 0.8 ? 'MEDIUM' : 'HARD';
  }
  // auto: grow with the member
  const t = user.lcTotals || {};
  const easy = Math.max(t.easy || 0, user.lcEasy || 0);
  const medium = Math.max(t.medium || 0, user.lcMedium || 0);
  if (easy < lc.autoEasyUntil) return 'EASY';
  if (medium < lc.autoMediumUntil) return rand() < 0.25 ? 'EASY' : 'MEDIUM';
  return rand() < 0.6 ? 'MEDIUM' : 'HARD';
}

async function listProblems(tag, difficulty, skip, limit) {
  const filters = {};
  if (tag) filters.tags = [tag];
  if (difficulty) filters.difficulty = difficulty;
  const data = await gql(LIST_QUERY, { categorySlug: '', limit, skip, filters });
  const list = data.problemsetQuestionList || { total: 0, questions: [] };
  return { total: list.total || 0, questions: list.questions || [] };
}

// Find one problem for this tag + difficulty that is free (not paid, not used before)
async function findCandidate(tag, difficulty, exclude, rand) {
  const usable = (q) => !q.paidOnly && !exclude.has(q.titleSlug);
  const first = await listProblems(tag, difficulty, 0, 50);
  if (first.total === 0) return null;

  // A random page first (fast)...
  const skip = first.total > 50 ? Math.floor(rand() * (first.total - 49)) : 0;
  const page = skip === 0 ? first : await listProblems(tag, difficulty, skip, 50);
  let pool = page.questions.filter(usable);

  // ...and if everything on it was used, look through the whole list
  if (!pool.length && first.total > 50) {
    for (let at = 0; at < first.total && !pool.length; at += 100) {
      pool = (await listProblems(tag, difficulty, at, 100)).questions.filter(usable);
    }
  }
  if (!pool.length) return null;
  return pool[Math.floor(rand() * pool.length)];
}

// Gives today's question. It stays the same all day. reroll=true gives a different one (limited per day).
async function getDailyQuestion(user, { reroll = false } = {}) {
  const id = user.discordId;
  const dateKey = getDateKey();
  let doc = await LeetCodeDaily.findOne({ discordId: id, dateKey });

  if (doc && !reroll) return { doc, isNew: false };
  if (doc && doc.solved) throw new LeetCodeError('You already solved today\'s question. Great job! A new one comes tomorrow. 🎉');
  if (doc && doc.rerolls >= lc.maxRerollsPerDay) throw new LeetCodeError(`You have used all ${lc.maxRerollsPerDay} "another question" tries for today.`);

  // Everything already solved or suggested is skipped, so a question never repeats
  const [solvedRows, dailyRows] = await Promise.all([
    LeetCodeSolve.find({ discordId: id }).select('slug').lean(),
    LeetCodeDaily.find({ discordId: id }).select('shown').lean(),
  ]);
  const exclude = new Set(solvedRows.map((s) => s.slug));
  for (const d of dailyRows) for (const s of d.shown) exclude.add(s);

  const rerolls = doc ? doc.rerolls + 1 : 0;
  const rand = seededRandom(`${id}|${dateKey}|${rerolls}`);

  // Topic: rotate through the member's picks day by day (no topics = any topic)
  const topics = (user.lcTopics || []).filter((s) => lc.topics.some((t) => t.slug === s));
  const tag = topics.length ? topics[(dayNumber(dateKey) + rerolls) % topics.length] : null;
  const wanted = chooseDifficulty(user, rand);

  // Try the wanted difficulty first, then the others, so the member always gets something
  const order = [wanted, ...['EASY', 'MEDIUM', 'HARD'].filter((d) => d !== wanted)];
  let pick = null;
  const pickDifficulty = ['easy', 'medium', 'hard'].includes(user.lcDifficulty);
  for (const diff of pickDifficulty ? [wanted] : order) {
    pick = await findCandidate(tag, diff, exclude, rand);
    if (pick) break;
  }
  if (!pick && tag) pick = await findCandidate(null, wanted, exclude, rand); // topic is empty? use any topic
  if (!pick) throw new LeetCodeError('I could not find a new question for your settings. Try another topic or difficulty with `/leetcode topics` or `/leetcode difficulty`.');

  const topicName = tag ? (lc.topics.find((t) => t.slug === tag) || {}).name || tag : 'Any topic';
  const fields = {
    slug: pick.titleSlug, title: pick.title, frontendId: String(pick.frontendQuestionId || ''),
    difficulty: pick.difficulty, topic: topicName, acRate: Math.round((pick.acRate || 0) * 10) / 10,
  };

  if (doc) {
    doc.set({ ...fields, rerolls });
    doc.shown.push(pick.titleSlug);
    await doc.save();
    return { doc, isNew: true };
  }
  try {
    doc = await LeetCodeDaily.create({ discordId: id, dateKey, ...fields, rerolls: 0, shown: [pick.titleSlug] });
  } catch (err) {
    if (err.code === 11000) return { doc: await LeetCodeDaily.findOne({ discordId: id, dateKey }), isNew: false };
    throw err;
  }
  return { doc, isNew: true };
}

const problemUrl = (slug) => `https://leetcode.com/problems/${slug}/`;
const profileUrl = (name) => `https://leetcode.com/u/${name}/`;

module.exports = {
  LeetCodeError, startLink, finishLink, syncUser, getDailyQuestion, fetchProfile,
  diffEmoji, problemUrl, profileUrl, chooseDifficulty, seededRandom, // the last two are exported for tests
};
