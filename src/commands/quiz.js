// ============================================================
// /quiz start | stats  -  Domain / topic wise quiz (buttons ke saath).
// Flow: sawal chuno -> ek-ek karke dikhao (A/B/C/D buttons, 30s timer)
//       -> sahi/galat + explanation -> Next -> aakhir mein score + XP.
// Quiz sirf user ko dikhta hai (ephemeral), taaki answers leak na hon.
// ============================================================
const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ComponentType, MessageFlags,
} = require('discord.js');
const config = require('../config');
const Question = require('../models/Question');
const QuizAttempt = require('../models/QuizAttempt');
const { getDateKey } = require('../utils/dates');
const { getOrCreateUser } = require('../utils/userHelper');
const { getLevelInfo } = require('../utils/levels');
const { pickQuestions, prepareQuestion, getCorrectIds, getQuizXpToday, calculateReward } = require('../services/quizService');
const { awardXP } = require('../services/xpService');
const { checkBadges } = require('../services/badgeService');

const LETTERS = ['A', 'B', 'C', 'D'];
const SECS = config.quiz.secondsPerQuestion;
const activeQuizzes = new Set(); // ek user ke ek saath 2 quiz nahi

// ---------- Buttons & Embeds ----------
const answerRow = () =>
  new ActionRowBuilder().addComponents(
    LETTERS.map((L, i) => new ButtonBuilder().setCustomId(`quiz_a:${i}`).setLabel(L).setStyle(ButtonStyle.Primary))
  );

const nextRow = () =>
  new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('quiz_next').setLabel('Next ➡️').setStyle(ButtonStyle.Success)
  );

function questionEmbed(q, i, n, domain) {
  const opts = q.options.map((o, idx) => `**${LETTERS[idx]})** ${o}`).join('\n');
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`🧠 ${domain} • ${q.topic}`)
    .setDescription(`**Q${i + 1}/${n}** · ${q.difficulty.toUpperCase()}\n\n${q.question}\n\n${opts}`)
    .setFooter({ text: `⏱️ ${SECS} second mein jawab do` });
}

function feedbackEmbed(q, picked, correct) {
  const answer = `**${LETTERS[q.correctIndex]})** ${q.options[q.correctIndex]}`;
  const head = picked === null ? '⏰ **Time khatam!**' : correct ? '✅ **Sahi jawab!**' : `❌ **Galat.** Tumne ${LETTERS[picked]} chuna.`;
  return new EmbedBuilder()
    .setColor(correct ? 0x2ecc71 : 0xe74c3c)
    .setDescription(`${head}\nSahi jawab: ${answer}${q.explanation ? `\n\n💡 ${q.explanation}` : ''}`);
}

// ---------- Quiz khatam: score save, XP do, summary banao ----------
async function finishQuiz({ userId, results, completed, domain, topic, alreadyCorrect }) {
  const xpToday = await getQuizXpToday(userId);
  const reward = calculateReward({ results, completed, alreadyCorrect, xpToday });

  await QuizAttempt.create({
    discordId: userId,
    domain,
    topic: topic || 'Mixed',
    total: results.length,
    correct: reward.correctCount,
    quizPoints: reward.awarded,
    dateKey: getDateKey(),
    questionIds: results.map((r) => r.id),
    correctIds: results.filter((r) => r.correct).map((r) => r.id),
  });

  const xp = await awardXP(userId, reward.awarded > 0 ? [{ amount: reward.awarded, reason: `Quiz: ${domain}`, source: 'quiz' }] : []);
  const badges = await checkBadges(userId);

  const lines = [`🎯 **Score: ${reward.correctCount}/${results.length}**`, `⭐ XP: **+${reward.awarded}**`];
  if (reward.perfect) lines.push('🏆 Perfect score bonus mila!');
  if (reward.capped) lines.push(`⚠️ Aaj ka quiz XP limit (${config.quiz.dailyXpCap}) poori ho gayi.`);
  if (reward.newCorrectCount === 0) lines.push('ℹ️ Naye sawal sahi nahi hue, isliye XP nahi mila (purane sahi sawal pe dobara XP nahi).');
  if (!completed) lines.push('ℹ️ Quiz beech mein chhoda, isliye completion bonus nahi.');
  if (xp.leveledUp) lines.push(`🆙 **Level Up!** Ab Level ${xp.level}`);
  for (const b of badges) lines.push(`${b.emoji} Naya badge: **${b.name}**`);

  return new EmbedBuilder().setColor(0xf1c40f).setTitle('📊 Quiz Complete').setDescription(lines.join('\n'));
}

// ---------- Quiz chalana ----------
async function runQuiz(interaction, questions, domain, topic, alreadyCorrect) {
  const userId = interaction.user.id;
  const n = questions.length;
  const results = [];

  await interaction.reply({
    embeds: [questionEmbed(questions[0], 0, n, domain)],
    components: [answerRow()],
    flags: MessageFlags.Ephemeral,
  });
  const msg = await interaction.fetchReply();

  for (let i = 0; i < n; i++) {
    const q = questions[i];

    // 1) Jawab ka intezaar (SECS second)
    let click = null;
    let picked = null;
    try {
      click = await msg.awaitMessageComponent({
        componentType: ComponentType.Button,
        time: SECS * 1000,
        filter: (x) => x.user.id === userId && x.customId.startsWith('quiz_a:'),
      });
      picked = Number(click.customId.split(':')[1]);
    } catch {
      // time khatam -> galat maana jayega
    }

    const correct = picked === q.correctIndex;
    results.push({ id: q._id, difficulty: q.difficulty, correct });
    const fb = feedbackEmbed(q, picked, correct);
    const isLast = i === n - 1;

    // 2) Aakhri sawal: feedback + summary ek saath
    if (isLast) {
      const summary = await finishQuiz({ userId, results, completed: true, domain, topic, alreadyCorrect });
      const payload = { embeds: [fb, summary], components: [] };
      if (click) await click.update(payload);
      else await interaction.editReply(payload).catch(() => {});
      return;
    }

    // 3) Feedback + Next button
    const payload = { embeds: [fb], components: [nextRow()] };
    if (click) await click.update(payload);
    else await interaction.editReply(payload).catch(() => {});

    // 4) Next ka intezaar (agar chhod diya toh quiz yahin khatam)
    let nx;
    try {
      nx = await msg.awaitMessageComponent({
        componentType: ComponentType.Button,
        time: 60000,
        filter: (x) => x.user.id === userId && x.customId === 'quiz_next',
      });
    } catch {
      const summary = await finishQuiz({ userId, results, completed: false, domain, topic, alreadyCorrect });
      await interaction.editReply({ embeds: [fb, summary], components: [] }).catch(() => {});
      return;
    }
    await nx.update({ embeds: [questionEmbed(questions[i + 1], i + 1, n, domain)], components: [answerRow()] });
  }
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('quiz')
    .setDescription('Topic / domain quiz')
    .addSubcommand((s) =>
      s.setName('start').setDescription('Quiz shuru karo')
        .addStringOption((o) =>
          o.setName('domain').setDescription('Domain').setRequired(true)
            .addChoices(...config.tracks.map((t) => ({ name: t, value: t })))
        )
        .addStringOption((o) => o.setName('topic').setDescription('Topic (optional, na chuno toh mixed)').setAutocomplete(true))
        .addIntegerOption((o) =>
          o.setName('questions').setDescription(`Kitne sawal (1-${config.quiz.maxQuestions})`)
            .setMinValue(1).setMaxValue(config.quiz.maxQuestions)
        )
    )
    .addSubcommand((s) => s.setName('stats').setDescription('Apne quiz stats dekho')),

  // Topic suggestions: selected domain ke approved questions ke topics
  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== 'topic') return interaction.respond([]);

    const domain = interaction.options.getString('domain');
    const filter = { status: 'approved' };
    if (domain) filter.domain = domain;

    const topics = await Question.distinct('topic', filter);
    const typed = focused.value.toLowerCase();
    await interaction.respond(
      topics.filter((t) => t.toLowerCase().includes(typed)).slice(0, 25).map((t) => ({ name: t.slice(0, 100), value: t.slice(0, 100) }))
    );
  },

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const userId = interaction.user.id;

    // ---------- STATS ----------
    if (sub === 'stats') {
      const user = await getOrCreateUser(interaction.user);
      const byDomain = await QuizAttempt.aggregate([
        { $match: { discordId: userId } },
        { $group: { _id: '$domain', quizzes: { $sum: 1 }, total: { $sum: '$total' }, correct: { $sum: '$correct' }, points: { $sum: '$quizPoints' } } },
        { $sort: { points: -1 } },
      ]);
      if (!byDomain.length) {
        return interaction.reply({ content: 'Abhi tak koi quiz nahi khela. `/quiz start` se shuru karo! 🧠', flags: MessageFlags.Ephemeral });
      }
      const totalQ = byDomain.reduce((s, d) => s + d.total, 0);
      const totalC = byDomain.reduce((s, d) => s + d.correct, 0);
      const lines = byDomain.map((d) => `**${d._id}** — ${d.quizzes} quiz • ${Math.round((d.correct / d.total) * 100)}% accuracy • 🧠 ${d.points} pts`);
      const embed = new EmbedBuilder()
        .setTitle('🧠 Your Quiz Stats')
        .setColor(0x5865f2)
        .addFields(
          { name: 'Quiz Points', value: `${user.quizPoints || 0}`, inline: true },
          { name: 'Quizzes', value: `${byDomain.reduce((s, d) => s + d.quizzes, 0)}`, inline: true },
          { name: 'Accuracy', value: `${Math.round((totalC / totalQ) * 100)}%`, inline: true },
          { name: 'Domain-wise', value: lines.join('\n') }
        );
      return interaction.reply({ embeds: [embed] });
    }

    // ---------- START ----------
    if (activeQuizzes.has(userId)) {
      return interaction.reply({ content: '⏳ Tumhara ek quiz pehle se chal raha hai. Pehle usse poora karo.', flags: MessageFlags.Ephemeral });
    }

    const domain = interaction.options.getString('domain');
    const topic = interaction.options.getString('topic');
    const count = interaction.options.getInteger('questions') || config.quiz.defaultQuestions;

    await getOrCreateUser(interaction.user);
    const picked = await pickQuestions({ domain, topic, count, discordId: userId });
    if (!picked.length) {
      return interaction.reply({
        content: `❌ **${domain}${topic ? ' / ' + topic : ''}** ke abhi approved questions nahi hain. Kisi aur topic try karo ya admin se questions add karwao.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const alreadyCorrect = await getCorrectIds(userId);
    activeQuizzes.add(userId);
    try {
      await runQuiz(interaction, picked.map(prepareQuestion), domain, topic, alreadyCorrect);
    } finally {
      activeQuizzes.delete(userId);
    }
  },
};
