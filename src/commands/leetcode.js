// ============================================================
// /leetcode  -  All LeetCode features in ONE command (so no other command is affected):
//   link | verify | unlink | sync | daily | topics add/remove/view/clear | difficulty | profile | leaderboard
//
// Easy setup for a member:  /leetcode link  ->  paste the code in the LeetCode profile Summary
//                           ->  /leetcode verify  ->  solve problems  ->  /leetcode sync
// ============================================================
const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ComponentType, MessageFlags,
} = require('discord.js');
const config = require('../config');
const User = require('../models/User');
const LeetCodeSolve = require('../models/LeetCodeSolve');
const LeetCodeDaily = require('../models/LeetCodeDaily');
const { getOrCreateUser } = require('../utils/userHelper');
const { getDateKey, getWeekKeys, getMonthPrefix } = require('../utils/dates');
const { getLevelInfo } = require('../utils/levels');
const { getLcStreaks, getLcStreak, lcSolved } = require('../utils/lcStats');
const svc = require('../services/leetcodeService');

const lc = config.leetcode;
const ORANGE = 0xffa116;
const MEDALS = ['🥇', '🥈', '🥉'];
const { diffEmoji, LeetCodeError } = svc;

const topicName = (slug) => (lc.topics.find((t) => t.slug === slug) || { name: slug }).name;
const eph = { flags: MessageFlags.Ephemeral };

// ---------------------------------------------------------------
// Leaderboard
// ---------------------------------------------------------------
// primary = ranking basis, secondary = tie-break
const BOARDS = {
  xp:      { title: 'LEETCODE XP',            primary: 'lcXp',     secondary: 'solved' },
  solved:  { title: 'PROBLEMS SOLVED',        primary: 'solved',   secondary: 'lcXp' },
  weekly:  { title: 'THIS WEEK (solved)',     primary: 'winSolved', secondary: 'lcXp', window: 'week' },
  monthly: { title: 'THIS MONTH (solved)',    primary: 'winSolved', secondary: 'lcXp', window: 'month' },
  streak:  { title: 'LEETCODE STREAK',        primary: 'streak',   secondary: 'solved' },
  easy:    { title: 'EASY SOLVED 🟢',         primary: 'easy',     secondary: 'solved' },
  medium:  { title: 'MEDIUM SOLVED 🟡',       primary: 'medium',   secondary: 'solved' },
  hard:    { title: 'HARD SOLVED 🔴',         primary: 'hard',     secondary: 'solved' },
};

async function loadBoardRows(board) {
  const users = await User.find({
    $or: [{ lcEasy: { $gt: 0 } }, { lcMedium: { $gt: 0 } }, { lcHard: { $gt: 0 } }, { lcPoints: { $gt: 0 } }],
  }).lean();
  const ids = users.map((u) => u.discordId);

  const streaks = await getLcStreaks(ids);
  let winMap = new Map();
  if (board.window) {
    const dateKey = board.window === 'week' ? { $in: getWeekKeys() } : { $regex: '^' + getMonthPrefix() };
    const rows = await LeetCodeSolve.aggregate([
      { $match: { discordId: { $in: ids }, dateKey } },
      { $group: { _id: '$discordId', n: { $sum: 1 } } },
    ]);
    winMap = new Map(rows.map((r) => [r._id, r.n]));
  }

  return users.map((u) => ({
    id: u.discordId,
    level: getLevelInfo(u.xp || 0).level,
    totalXp: u.xp || 0,
    lcXp: u.lcPoints || 0,
    easy: u.lcEasy || 0,
    medium: u.lcMedium || 0,
    hard: u.lcHard || 0,
    solved: lcSolved(u),
    streak: streaks.get(u.discordId) || 0,
    winSolved: winMap.get(u.discordId) || 0,
  }));
}

function boardRowText(r, board) {
  const seg = (key, text) => (board.primary === key ? `**${text}**` : text);
  const parts = [`Lv ${r.level}`, `⭐ ${r.totalXp}`];
  parts.push(seg('solved', `💻 ${r.solved}`) + ` (${seg('easy', `🟢${r.easy}`)} ${seg('medium', `🟡${r.medium}`)} ${seg('hard', `🔴${r.hard}`)})`);
  if (board.window) parts.push(seg('winSolved', `📅 ${r.winSolved} solved`));
  parts.push(seg('lcXp', `⚡ ${r.lcXp} LC XP`), seg('streak', `🔥 ${r.streak}d`));
  return parts.join(' • ');
}

function boardCompare(me, other, mode) {
  const stats = [['solved', '💻 solved'], ['lcXp', '⚡ LC XP'], ['hard', '🔴 hard'], ['streak', '🔥 streak'], ['totalXp', '⭐ XP']];
  const diffs = stats
    .map(([k, label]) => ({ label, d: mode === 'above' ? other[k] - me[k] : me[k] - other[k] }))
    .filter((x) => x.d !== 0)
    .map((x) => `${x.label} ${x.d > 0 ? '+' : ''}${x.d}`);
  return diffs.length ? diffs.join(' • ') : 'Every stat is equal!';
}

async function showLeaderboard(interaction) {
  await interaction.deferReply();
  const board = BOARDS[interaction.options.getString('category') || 'xp'];

  let rows = (await loadBoardRows(board)).filter((r) => r[board.primary] > 0);
  if (!rows.length) {
    return interaction.editReply('Nobody is on the LeetCode leaderboard yet. Start with `/leetcode link`! 🚀');
  }

  rows.sort((a, b) => b[board.primary] - a[board.primary] || b[board.secondary] - a[board.secondary]);
  rows.forEach((r, i) => {
    const prev = rows[i - 1];
    const tie = prev && prev[board.primary] === r[board.primary] && prev[board.secondary] === r[board.secondary];
    r.rank = tie ? prev.rank : i + 1;
  });

  const lines = rows.slice(0, 10).map((r) => `${MEDALS[r.rank - 1] || `**#${r.rank}**`} <@${r.id}>\n┗ ${boardRowText(r, board)}`);
  const legend = '`Lv`=Level  ⭐=Total XP  💻=Solved (🟢Easy 🟡Medium 🔴Hard)  ⚡=XP from LeetCode  🔥=LeetCode streak';

  const embed = new EmbedBuilder()
    .setTitle(`🧩 ${board.title} LEADERBOARD`)
    .setColor(ORANGE)
    .setDescription(legend + '\n\n' + lines.join('\n'));

  const me = rows.find((r) => r.id === interaction.user.id);
  if (!me) {
    embed.setFooter({ text: 'You are not on this leaderboard yet. Use /leetcode link, then /leetcode sync' });
  } else {
    embed.setFooter({ text: `Your Rank: #${me.rank} • Total ${rows.length} members` });
    const above = rows.filter((r) => r.rank < me.rank).pop();
    if (above) {
      embed.addFields({ name: '📊 Gap to the person above you', value: `<@${above.id}> (#${above.rank}) is ahead of you:\n${boardCompare(me, above, 'above')}` });
    } else {
      const below = rows.find((r) => r.rank > me.rank);
      embed.addFields({
        name: '👑 You are #1!',
        value: below ? `<@${below.id}> is behind you. Your lead:\n${boardCompare(me, below, 'below')}` : 'Only you are here for now. Invite others! 😄',
      });
    }
  }
  await interaction.editReply({ embeds: [embed] });
}

// ---------------------------------------------------------------
// Sync result (used by the command and by the button on /leetcode daily)
// ---------------------------------------------------------------
function buildSyncEmbed(discordUser, res) {
  const lines = [];
  if (!res.solved.length) {
    lines.push(res.checked
      ? 'No new problems. Everything I can see is already counted. ✅'
      : 'No accepted submissions found since you linked your account. Solve a problem on LeetCode and sync again!');
  }
  for (const s of res.solved) {
    lines.push(`${diffEmoji(s.difficulty)} **${s.frontendId ? s.frontendId + '. ' : ''}${s.title}** (${s.difficulty}) – ${s.xp > 0 ? `+${s.xp} XP` : 'no XP (daily limit)'}`);
  }
  if (res.dailyDone) lines.push(`\n🎯 You solved today's suggested question! **+${lc.dailyBonus} bonus XP**`);
  if (res.capReached && res.solved.length) lines.push(`\n⚠️ Daily LeetCode XP limit (${lc.dailyXpCap}) reached. More problems still count as solved, but give no XP until tomorrow.`);
  if (res.reward && res.reward.leveledUp) lines.push(`\n🆙 **Level Up!** You are now Level ${res.reward.level}.`);
  for (const b of res.newBadges) lines.push(`${b.emoji} New badge: **${b.name}** – ${b.description}`);

  const embed = new EmbedBuilder()
    .setTitle('🔄 LeetCode Synced')
    .setColor(res.solved.length ? 0x2ecc71 : ORANGE)
    .setDescription(lines.join('\n'))
    .addFields({ name: 'On LeetCode', value: `Total ${res.totals.all} • 🟢 ${res.totals.easy} • 🟡 ${res.totals.medium} • 🔴 ${res.totals.hard}` });
  if (res.reward) embed.addFields({ name: '⭐ XP Earned', value: `+${res.reward.total} XP (total ${res.reward.xp})`, inline: true });
  embed.setFooter({ text: `${discordUser.username} • I read your latest 20 accepted submissions, so sync at least once a day.` });
  return embed;
}

// ---------------------------------------------------------------
// Daily question view
// ---------------------------------------------------------------
function buildDailyView(doc, user, linked) {
  const left = Math.max(0, lc.maxRerollsPerDay - doc.rerolls);
  const xp = lc.xp[doc.difficulty.toLowerCase()] || 0;
  const embed = new EmbedBuilder()
    .setTitle("🧩 Today's LeetCode Question")
    .setColor(doc.solved ? 0x2ecc71 : ORANGE)
    .setDescription(
      `${diffEmoji(doc.difficulty)} **[${doc.frontendId ? doc.frontendId + '. ' : ''}${doc.title}](${svc.problemUrl(doc.slug)})**\n\n` +
      (doc.solved ? '✅ **You solved it today!** A new question comes tomorrow.' : 'Solve it on LeetCode, then press **I solved it** (or use `/leetcode sync`).')
    )
    .addFields(
      { name: 'Topic', value: doc.topic, inline: true },
      { name: 'Difficulty', value: doc.difficulty, inline: true },
      { name: 'Acceptance', value: doc.acRate ? `${doc.acRate}%` : '—', inline: true },
      { name: '⭐ Reward', value: `+${xp} XP + ${lc.dailyBonus} bonus`, inline: true }
    );
  const mine = (user.lcTopics || []).length ? (user.lcTopics.map(topicName).join(', ')) : 'none (any topic)';
  embed.setFooter({ text: `Your topics: ${mine} • Difficulty: ${user.lcDifficulty || 'auto'}${linked ? '' : ' • Link your account to earn XP: /leetcode link'}` });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setLabel('Open on LeetCode').setStyle(ButtonStyle.Link).setURL(svc.problemUrl(doc.slug)),
    new ButtonBuilder().setCustomId('lc_sync').setLabel('✅ I solved it').setStyle(ButtonStyle.Success).setDisabled(!linked || doc.solved),
    new ButtonBuilder().setCustomId('lc_reroll').setLabel(`🔄 Another (${left} left)`).setStyle(ButtonStyle.Secondary).setDisabled(doc.solved || left === 0)
  );
  return { embeds: [embed], components: [row] };
}

async function showDaily(interaction, user) {
  await interaction.deferReply(eph);
  const { doc } = await svc.getDailyQuestion(user);
  const linked = !!user.lcUsername;
  const message = await interaction.editReply(buildDailyView(doc, user, linked));

  const collector = message.createMessageComponentCollector({
    componentType: ComponentType.Button, time: 10 * 60 * 1000, filter: (i) => i.user.id === interaction.user.id,
  });

  collector.on('collect', async (i) => {
    try {
      const fresh = await User.findOne({ discordId: i.user.id });
      if (i.customId === 'lc_reroll') {
        await i.deferUpdate();
        const { doc: next } = await svc.getDailyQuestion(fresh, { reroll: true });
        await interaction.editReply(buildDailyView(next, fresh, !!fresh.lcUsername));
      } else if (i.customId === 'lc_sync') {
        await i.deferReply(eph);
        const res = await svc.syncUser(fresh);
        await i.editReply({ embeds: [buildSyncEmbed(i.user, res)] });
        const today = await LeetCodeDaily.findOne({ discordId: i.user.id, dateKey: getDateKey() });
        if (today) await interaction.editReply(buildDailyView(today, fresh, true));
      }
    } catch (err) {
      const text = err instanceof LeetCodeError ? `❌ ${err.message}` : '❌ Something went wrong. Please try again in a moment.';
      if (!(err instanceof LeetCodeError)) console.error(err);
      if (i.deferred || i.replied) await i.followUp({ content: text, ...eph }).catch(() => {});
      else await i.reply({ content: text, ...eph }).catch(() => {});
    }
  });
  collector.on('end', () => interaction.editReply({ components: [] }).catch(() => {}));
}

// ---------------------------------------------------------------
// Command definition
// ---------------------------------------------------------------
module.exports = {
  data: new SlashCommandBuilder()
    .setName('leetcode')
    .setDescription('LeetCode: link your account, earn XP, get a daily question')
    .addSubcommand((s) =>
      s.setName('link').setDescription('Step 1: link your LeetCode account')
        .addStringOption((o) => o.setName('username').setDescription('Your LeetCode username').setRequired(true).setMaxLength(80))
    )
    .addSubcommand((s) => s.setName('verify').setDescription('Step 2: verify the account after adding the code to your profile'))
    .addSubcommand((s) => s.setName('unlink').setDescription('Remove your linked LeetCode account'))
    .addSubcommand((s) => s.setName('sync').setDescription('Count your new solved problems and get XP'))
    .addSubcommand((s) => s.setName('daily').setDescription("Get today's question (from your topics)"))
    .addSubcommandGroup((g) =>
      g.setName('topics').setDescription('Choose the topics for your daily question')
        .addSubcommand((s) =>
          s.setName('add').setDescription('Add a topic')
            .addStringOption((o) => o.setName('topic').setDescription('Topic').setRequired(true).setAutocomplete(true))
        )
        .addSubcommand((s) =>
          s.setName('remove').setDescription('Remove a topic')
            .addStringOption((o) => o.setName('topic').setDescription('Topic').setRequired(true).setAutocomplete(true))
        )
        .addSubcommand((s) => s.setName('view').setDescription('See your topics'))
        .addSubcommand((s) => s.setName('clear').setDescription('Remove all topics (any topic)'))
    )
    .addSubcommand((s) =>
      s.setName('difficulty').setDescription('Choose how hard your daily question should be')
        .addStringOption((o) =>
          o.setName('level').setDescription('Difficulty').setRequired(true)
            .addChoices(
              { name: 'Auto (grows with you)', value: 'auto' },
              { name: 'Easy', value: 'easy' },
              { name: 'Medium', value: 'medium' },
              { name: 'Hard', value: 'hard' },
              { name: 'Mix', value: 'mix' }
            )
        )
    )
    .addSubcommand((s) =>
      s.setName('profile').setDescription('See a LeetCode profile')
        .addUserOption((o) => o.setName('user').setDescription("See someone else's (optional)"))
    )
    .addSubcommand((s) =>
      s.setName('leaderboard').setDescription('LeetCode rankings')
        .addStringOption((o) =>
          o.setName('category').setDescription('Which leaderboard? (default: LeetCode XP)')
            .addChoices(
              { name: 'LeetCode XP', value: 'xp' },
              { name: 'Problems solved', value: 'solved' },
              { name: 'This week (solved)', value: 'weekly' },
              { name: 'This month (solved)', value: 'monthly' },
              { name: 'LeetCode streak', value: 'streak' },
              { name: 'Easy solved', value: 'easy' },
              { name: 'Medium solved', value: 'medium' },
              { name: 'Hard solved', value: 'hard' }
            )
        )
    ),

  // Suggestions while typing a topic
  async autocomplete(interaction) {
    const focused = interaction.options.getFocused().toLowerCase();
    const sub = interaction.options.getSubcommand();
    const user = await User.findOne({ discordId: interaction.user.id }).lean();
    const mine = new Set((user && user.lcTopics) || []);

    const list = lc.topics.filter((t) => (sub === 'remove' ? mine.has(t.slug) : !mine.has(t.slug)));
    await interaction.respond(
      list.filter((t) => t.name.toLowerCase().includes(focused)).slice(0, 25).map((t) => ({ name: t.name, value: t.slug }))
    );
  },

  async execute(interaction) {
    const group = interaction.options.getSubcommandGroup(false);
    const sub = interaction.options.getSubcommand();
    const id = interaction.user.id;

    try {
      if (sub === 'leaderboard') return await showLeaderboard(interaction);

      const user = await getOrCreateUser(interaction.user);

      // ---------- LINK ----------
      if (sub === 'link') {
        await interaction.deferReply(eph);
        if (user.lcUsername) {
          return interaction.editReply(`✅ You are already linked to **${user.lcUsername}**. Use \`/leetcode unlink\` first if you want to change it.`);
        }
        const { username, code } = await svc.startLink(user, interaction.options.getString('username'));
        return interaction.editReply(
          `🔗 Found **${username}**. Now prove it is your account (takes 1 minute):\n\n` +
          `**1.** Open https://leetcode.com/profile/ → **Edit Profile**\n` +
          `**2.** In **Summary**, paste this code and save:\n\`\`\`${code}\`\`\`\n` +
          `**3.** Come back and run \`/leetcode verify\`\n\n` +
          `The code is valid for ${lc.verifyMinutes} minutes. You can delete it from your profile after verifying.`
        );
      }

      // ---------- VERIFY ----------
      if (sub === 'verify') {
        await interaction.deferReply(eph);
        const { profile, imported } = await svc.finishLink(user);
        const oldSolves = imported.easy + imported.medium + imported.hard;
        const importLine = oldSolves
          ? `📥 Your old solves are counted too: 🟢 ${imported.easy} • 🟡 ${imported.medium} • 🔴 ${imported.hard} = **+${imported.xp} XP**` +
            `${imported.reward && imported.reward.leveledUp ? `\n🆙 You are now Level ${imported.reward.level}!` : ''}` +
            `${imported.newBadges.map((b) => `\n${b.emoji} New badge: **${b.name}**`).join('')}\n`
          : '';
        return interaction.editReply(
          `✅ **${profile.username}** is linked!\n` + importLine +
          `Solve new problems on LeetCode and run \`/leetcode sync\` to earn more XP.\n` +
          `Next: pick your topics with \`/leetcode topics add\`, then get a question with \`/leetcode daily\`.`
        );
      }

      // ---------- UNLINK ----------
      if (sub === 'unlink') {
        if (!user.lcUsername && !user.lcPendingUsername) return interaction.reply({ content: 'You have no linked account.', ...eph });
        await User.updateOne({ discordId: id }, { $unset: { lcUsername: '', lcPendingUsername: '', lcVerifyCode: '', lcVerifyExpires: '', lcLastSync: '' } });
        return interaction.reply({ content: '🔓 Unlinked. Your XP and solved problems stay with you; link again any time.', ...eph });
      }

      // ---------- SYNC ----------
      if (sub === 'sync') {
        await interaction.deferReply();
        const res = await svc.syncUser(user);
        return interaction.editReply({ embeds: [buildSyncEmbed(interaction.user, res)] });
      }

      // ---------- DAILY ----------
      if (sub === 'daily') return await showDaily(interaction, user);

      // ---------- TOPICS ----------
      if (group === 'topics') {
        const topics = user.lcTopics || [];
        if (sub === 'view') {
          return interaction.reply({
            content: topics.length
              ? `📚 Your topics: ${topics.map(topicName).join(', ')}\nDifficulty: **${user.lcDifficulty || 'auto'}**`
              : 'You have no topics yet, so questions come from any topic. Add some with `/leetcode topics add`.',
            ...eph,
          });
        }
        if (sub === 'clear') {
          await User.updateOne({ discordId: id }, { $set: { lcTopics: [] } });
          return interaction.reply({ content: '🧹 Topics cleared. Your daily question can now be from any topic.', ...eph });
        }

        const input = interaction.options.getString('topic').trim().toLowerCase();
        const topic = lc.topics.find((t) => t.slug === input || t.name.toLowerCase() === input);
        if (!topic) return interaction.reply({ content: '❌ I do not know that topic. Pick one from the suggestions while typing.', ...eph });

        if (sub === 'add') {
          if (topics.includes(topic.slug)) return interaction.reply({ content: `**${topic.name}** is already in your list.`, ...eph });
          if (topics.length >= lc.maxTopics) return interaction.reply({ content: `❌ You can keep up to ${lc.maxTopics} topics. Remove one first with \`/leetcode topics remove\`.`, ...eph });
          await User.updateOne({ discordId: id }, { $addToSet: { lcTopics: topic.slug } });
          return interaction.reply({ content: `✅ Added **${topic.name}**. Your topics: ${[...topics, topic.slug].map(topicName).join(', ')}`, ...eph });
        }
        // remove
        await User.updateOne({ discordId: id }, { $pull: { lcTopics: topic.slug } });
        const rest = topics.filter((t) => t !== topic.slug);
        return interaction.reply({ content: `✅ Removed **${topic.name}**. Your topics: ${rest.length ? rest.map(topicName).join(', ') : 'none (any topic)'}`, ...eph });
      }

      // ---------- DIFFICULTY ----------
      if (sub === 'difficulty') {
        const level = interaction.options.getString('level');
        await User.updateOne({ discordId: id }, { $set: { lcDifficulty: level } });
        const note = level === 'auto' ? `Easy until you solve ${lc.autoEasyUntil} Easy problems, then Medium, then Medium + Hard.` : '';
        return interaction.reply({ content: `✅ Daily question difficulty: **${level}**. ${note}\nIt applies from your next question (use the 🔄 button to get one now).`, ...eph });
      }

      // ---------- PROFILE ----------
      if (sub === 'profile') {
        const target = interaction.options.getUser('user') || interaction.user;
        const u = await User.findOne({ discordId: target.id }).lean();
        if (!u || (!u.lcUsername && !lcSolved(u))) {
          return interaction.reply({
            content: target.id === id ? 'You have not linked LeetCode yet. Start with `/leetcode link`.' : `${target.username} has not linked LeetCode.`,
            ...eph,
          });
        }
        await interaction.deferReply();
        const [streak, weekSolved, daily] = await Promise.all([
          getLcStreak(target.id),
          LeetCodeSolve.countDocuments({ discordId: target.id, dateKey: { $in: getWeekKeys() } }),
          LeetCodeDaily.findOne({ discordId: target.id, dateKey: getDateKey() }).lean(),
        ]);
        const t = u.lcTotals || {};
        const rank = (await User.countDocuments({ lcPoints: { $gt: u.lcPoints || 0 } })) + 1;
        const info = getLevelInfo(u.xp || 0);

        const embed = new EmbedBuilder()
          .setTitle(`🧩 ${target.username}'s LeetCode`)
          .setColor(ORANGE)
          .setThumbnail(target.displayAvatarURL())
          .setDescription(u.lcUsername ? `[${u.lcUsername}](${svc.profileUrl(u.lcUsername)})` : 'Account unlinked')
          .addFields(
            { name: 'On LeetCode (last sync)', value: `Total **${t.all || 0}** • 🟢 ${t.easy || 0} • 🟡 ${t.medium || 0} • 🔴 ${t.hard || 0}${t.ranking ? `\nGlobal rank: ${t.ranking.toLocaleString('en-US')}` : ''}` },
            { name: '💻 Counted by CodeMate', value: `**${lcSolved(u)}** • 🟢 ${u.lcEasy || 0} • 🟡 ${u.lcMedium || 0} • 🔴 ${u.lcHard || 0}`, inline: false },
            { name: '⚡ LeetCode XP', value: `${u.lcPoints || 0}`, inline: true },
            { name: '🌍 LeetCode Rank', value: `#${rank}`, inline: true },
            { name: '🔥 LC Streak', value: `${streak} day(s)`, inline: true },
            { name: '📅 Solved This Week', value: `${weekSolved}`, inline: true },
            { name: '🎖️ Level', value: `${info.level} (${u.xp || 0} XP)`, inline: true },
            { name: '🎯 Daily Question', value: daily ? `${daily.solved ? '✅' : '⏳'} ${diffEmoji(daily.difficulty)} ${daily.title}` : 'Not picked today', inline: true },
            { name: '📚 Topics', value: (u.lcTopics || []).length ? u.lcTopics.map(topicName).join(', ') : 'Any topic', inline: true },
            { name: '🎚️ Difficulty', value: u.lcDifficulty || 'auto', inline: true }
          );
        return interaction.editReply({ embeds: [embed] });
      }
    } catch (err) {
      if (!(err instanceof LeetCodeError)) throw err; // unexpected errors go to the common handler
      if (interaction.deferred || interaction.replied) return interaction.editReply({ content: `❌ ${err.message}`, embeds: [], components: [] }).catch(() => {});
      return interaction.reply({ content: `❌ ${err.message}`, ...eph }).catch(() => {});
    }
  },
};
