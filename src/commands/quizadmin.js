// ============================================================
// /quizadmin add | generate | review | bank  -  Admins only.
//  add      : add one question yourself (it is approved right away)
//  generate : ask Gemini AI to write DRAFT questions
//  review   : look at the drafts one by one -> Approve / Reject
//  bank     : counts of the question bank
// AI questions reach students only after you review them.
// ============================================================
const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  PermissionFlagsBits, MessageFlags,
} = require('discord.js');
const config = require('../config');
const Question = require('../models/Question');
const { requireAdmin } = require('../utils/permissions');
const { generateQuestions } = require('../services/geminiService');

const LETTERS = ['A', 'B', 'C', 'D'];
const domainChoices = config.tracks.map((t) => ({ name: t, value: t }));
const difficultyChoices = [
  { name: 'Easy', value: 'easy' }, { name: 'Medium', value: 'medium' }, { name: 'Hard', value: 'hard' },
];

function draftEmbed(q, i, n) {
  const opts = q.options.map((o, idx) => `${idx === q.correctIndex ? '✅' : '▫️'} **${LETTERS[idx]})** ${o}`).join('\n');
  return new EmbedBuilder()
    .setColor(0x9b59b6)
    .setTitle(`📝 Review ${i + 1}/${n} • ${q.domain} / ${q.topic} • ${q.difficulty}`)
    .setDescription(`${q.question}\n\n${opts}\n\n💡 ${q.explanation || '(no explanation)'}`)
    .setFooter({ text: `Source: ${q.source} • Reject it if it looks wrong` });
}

const reviewRow = () =>
  new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('qr_ok').setLabel('Approve').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('qr_no').setLabel('Reject').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('qr_skip').setLabel('Skip').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('qr_stop').setLabel('Stop').setStyle(ButtonStyle.Secondary)
  );

const reviewSummary = (approved, rejected, left) =>
  new EmbedBuilder().setColor(0x2ecc71).setTitle('✅ Review Done')
    .setDescription(`Approved: **${approved}** • Rejected: **${rejected}** • Drafts left: **${left}**`);

module.exports = {
  data: new SlashCommandBuilder()
    .setName('quizadmin')
    .setDescription('Admin: manage the quiz questions')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) =>
      s.setName('add').setDescription('Add one question')
        .addStringOption((o) => o.setName('domain').setDescription('Domain').setRequired(true).addChoices(...domainChoices))
        .addStringOption((o) => o.setName('topic').setDescription('Topic (e.g. React Hooks)').setRequired(true).setMaxLength(60))
        .addStringOption((o) => o.setName('difficulty').setDescription('Difficulty').setRequired(true).addChoices(...difficultyChoices))
        .addStringOption((o) => o.setName('question').setDescription('The question').setRequired(true).setMinLength(10).setMaxLength(300))
        .addStringOption((o) => o.setName('option_a').setDescription('Option A').setRequired(true).setMaxLength(100))
        .addStringOption((o) => o.setName('option_b').setDescription('Option B').setRequired(true).setMaxLength(100))
        .addStringOption((o) => o.setName('option_c').setDescription('Option C').setRequired(true).setMaxLength(100))
        .addStringOption((o) => o.setName('option_d').setDescription('Option D').setRequired(true).setMaxLength(100))
        .addStringOption((o) =>
          o.setName('correct').setDescription('The correct option').setRequired(true)
            .addChoices(...LETTERS.map((L, i) => ({ name: L, value: String(i) })))
        )
        .addStringOption((o) => o.setName('explanation').setDescription('Why the answer is correct (optional)').setMaxLength(300))
    )
    .addSubcommand((s) =>
      s.setName('generate').setDescription('Create draft questions with Gemini AI')
        .addStringOption((o) => o.setName('domain').setDescription('Domain').setRequired(true).addChoices(...domainChoices))
        .addStringOption((o) => o.setName('topic').setDescription('Topic (e.g. CSS Flexbox)').setRequired(true).setMaxLength(60))
        .addStringOption((o) => o.setName('difficulty').setDescription('Difficulty').setRequired(true).addChoices(...difficultyChoices))
        .addIntegerOption((o) => o.setName('count').setDescription('How many questions (1-10, default 5)').setMinValue(1).setMaxValue(10))
    )
    .addSubcommand((s) => s.setName('review').setDescription('Check AI drafts and approve or reject them'))
    .addSubcommand((s) => s.setName('bank').setDescription('Question bank counts')),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;
    const sub = interaction.options.getSubcommand();
    const ephemeral = MessageFlags.Ephemeral;

    // ---------- ADD ----------
    if (sub === 'add') {
      const options = ['option_a', 'option_b', 'option_c', 'option_d'].map((k) => interaction.options.getString(k).trim());
      if (new Set(options.map((o) => o.toLowerCase())).size !== 4) {
        return interaction.reply({ content: '❌ All four options must be different.', flags: ephemeral });
      }
      const q = await Question.create({
        domain: interaction.options.getString('domain'),
        topic: interaction.options.getString('topic').trim(),
        difficulty: interaction.options.getString('difficulty'),
        question: interaction.options.getString('question').trim(),
        options,
        correctIndex: Number(interaction.options.getString('correct')),
        explanation: interaction.options.getString('explanation') || '',
        status: 'approved',
        source: 'manual',
        createdBy: interaction.user.id,
      });
      return interaction.reply({ content: `✅ The question was added (**${q.domain} / ${q.topic}**).`, flags: ephemeral });
    }

    // ---------- GENERATE ----------
    if (sub === 'generate') {
      if (!config.geminiApiKey) {
        return interaction.reply({ content: '❌ The bot could not find `GEMINI_API_KEY`. Check: (1) the name in the Environment is exactly `GEMINI_API_KEY`, (2) the value has no spaces or quotes and you saved it, (3) you Restarted the bot AFTER that. After the restart, the logs should show `Gemini key ✅ set`.', flags: ephemeral });
      }
      await interaction.deferReply({ flags: ephemeral });

      const domain = interaction.options.getString('domain');
      const topic = interaction.options.getString('topic').trim();
      const difficulty = interaction.options.getString('difficulty');
      const count = interaction.options.getInteger('count') || 5;

      let items;
      try {
        items = await generateQuestions({ domain, topic, difficulty, count });
      } catch (err) {
        console.error('Gemini error:', err.message);
        return interaction.editReply(`❌ Could not create the questions: ${err.message}`);
      }
      if (!items.length) return interaction.editReply('❌ The AI answers were not in the right format. Please try again.');

      await Question.insertMany(items.map((it) => ({ ...it, domain, topic, difficulty, status: 'draft', source: 'ai', createdBy: interaction.user.id })));
      return interaction.editReply(`✅ **${items.length}** draft questions were created (${domain} / ${topic}). Now check them with \`/quizadmin review\` and approve.`);
    }

    // ---------- BANK ----------
    if (sub === 'bank') {
      const rows = await Question.aggregate([{ $group: { _id: { domain: '$domain', status: '$status' }, n: { $sum: 1 } } }]);
      if (!rows.length) return interaction.reply({ content: 'The question bank is empty for now.', flags: ephemeral });
      const map = {};
      for (const r of rows) {
        map[r._id.domain] = map[r._id.domain] || { approved: 0, draft: 0, rejected: 0 };
        map[r._id.domain][r._id.status] = r.n;
      }
      const lines = Object.entries(map).map(([d, v]) => `**${d}** — ✅ ${v.approved} approved • 📝 ${v.draft} draft • ❌ ${v.rejected} rejected`);
      return interaction.reply({ embeds: [new EmbedBuilder().setTitle('📚 Question Bank').setColor(0x9b59b6).setDescription(lines.join('\n'))], flags: ephemeral });
    }

    // ---------- REVIEW ----------
    const drafts = await Question.find({ status: 'draft' }).sort({ createdAt: 1 }).limit(20);
    if (!drafts.length) return interaction.reply({ content: 'There are no drafts to review. 🎉', flags: ephemeral });

    const n = drafts.length;
    let approved = 0;
    let rejected = 0;
    await interaction.reply({ embeds: [draftEmbed(drafts[0], 0, n)], components: [reviewRow()], flags: ephemeral });
    const msg = await interaction.fetchReply();

    for (let i = 0; i < n; i++) {
      let click;
      try {
        click = await msg.awaitMessageComponent({ time: 180000, filter: (x) => x.user.id === interaction.user.id });
      } catch {
        await interaction.editReply({ embeds: [reviewSummary(approved, rejected, n - i)], components: [] }).catch(() => {});
        return;
      }

      const action = click.customId;
      if (action === 'qr_ok') { await Question.updateOne({ _id: drafts[i]._id }, { status: 'approved' }); approved++; }
      if (action === 'qr_no') { await Question.updateOne({ _id: drafts[i]._id }, { status: 'rejected' }); rejected++; }

      if (action === 'qr_stop' || i === n - 1) {
        const left = action === 'qr_stop' ? n - i : 0;
        await click.update({ embeds: [reviewSummary(approved, rejected, left)], components: [] });
        return;
      }
      await click.update({ embeds: [draftEmbed(drafts[i + 1], i + 1, n)], components: [reviewRow()] });
    }
  },
};
