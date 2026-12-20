// ============================================================
// /admin dashboard | reports | resolve  -  Admins only.
// ============================================================
const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const User = require('../models/User');
const CheckIn = require('../models/CheckIn');
const XPLog = require('../models/XPLog');
const Report = require('../models/Report');
const Warning = require('../models/Warning');
const Question = require('../models/Question');
const QuizAttempt = require('../models/QuizAttempt');
const Challenge = require('../models/Challenge');
const LeetCodeSolve = require('../models/LeetCodeSolve');
const { requireAdmin } = require('../utils/permissions');
const { getDateKey, getWeekKeys, shiftDateKey } = require('../utils/dates');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('admin')
    .setDescription('Admin: dashboard and reports')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) => s.setName('dashboard').setDescription('Community overview'))
    .addSubcommand((s) => s.setName('reports').setDescription('See the open reports'))
    .addSubcommand((s) =>
      s.setName('resolve').setDescription('Mark a report as resolved')
        .addIntegerOption((o) => o.setName('report_no').setDescription('Report number (e.g. 3)').setRequired(true).setMinValue(1))
    ),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;
    const sub = interaction.options.getSubcommand();

    // ---------- REPORTS ----------
    if (sub === 'reports') {
      const list = await Report.find({ status: 'open' }).sort({ reportNo: 1 }).limit(10);
      if (!list.length) return interaction.reply({ content: '✅ There are no open reports.', flags: MessageFlags.Ephemeral });
      const lines = list.map((r) =>
        `**#${r.reportNo}** by <@${r.reporterId}> → ${r.reportedId ? `<@${r.reportedId}>` : '—'}\n${r.reason}`
      );
      return interaction.reply({
        embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle('🚩 Open Reports').setDescription(lines.join('\n\n')).setFooter({ text: '/admin resolve report_no:<number>' })],
        flags: MessageFlags.Ephemeral,
      });
    }

    // ---------- RESOLVE ----------
    if (sub === 'resolve') {
      const no = interaction.options.getInteger('report_no');
      const r = await Report.findOneAndUpdate({ reportNo: no, status: 'open' }, { status: 'resolved', resolvedBy: interaction.user.id });
      return interaction.reply({
        content: r ? `✅ Report **#${no}** resolved.` : `❌ Open report #${no} not found.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    // ---------- DASHBOARD ----------
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const today = getDateKey();
    const weekKeys = getWeekKeys();
    const since7 = shiftDateKey(today, -6);
    const sevenDaysAgo = new Date(Date.now() - 7 * 86400000);

    const [
      registered, checkinsToday, checkinsWeek, active7, newWeek, newToday,
      openReports, reportedAccounts, warningsWeek, xpWeekRows,
      approvedQ, draftQ, quizzesWeek, activeChallenges, lcLinked, lcSolvesWeek,
    ] = await Promise.all([
      User.countDocuments(),
      CheckIn.countDocuments({ dateKey: today }),
      CheckIn.countDocuments({ dateKey: { $in: weekKeys } }),
      CheckIn.distinct('discordId', { dateKey: { $gte: since7 } }),
      User.countDocuments({ joinedAt: { $gte: sevenDaysAgo } }),
      User.countDocuments({ joinedAt: { $gte: new Date(Date.now() - 86400000) } }),
      Report.countDocuments({ status: 'open' }),
      Report.distinct('reportedId', { status: 'open', reportedId: { $ne: null } }),
      Warning.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
      XPLog.aggregate([{ $match: { dateKey: { $in: weekKeys } } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
      Question.countDocuments({ status: 'approved' }),
      Question.countDocuments({ status: 'draft' }),
      QuizAttempt.countDocuments({ dateKey: { $in: weekKeys } }),
      Challenge.countDocuments({ active: true, endDate: { $gte: today } }),
      User.countDocuments({ lcUsername: { $exists: true } }),
      LeetCodeSolve.countDocuments({ dateKey: { $in: weekKeys } }),
    ]);

    const totalMembers = interaction.guild ? interaction.guild.memberCount : registered;
    const engagement = registered ? Math.round((active7.length / registered) * 100) : 0;
    const xpWeek = xpWeekRows.length ? xpWeekRows[0].total : 0;

    const embed = new EmbedBuilder()
      .setTitle('🛡️ ADMIN DASHBOARD')
      .setColor(0x2c3e50)
      .addFields(
        { name: '👥 Total Members', value: `${totalMembers}`, inline: true },
        { name: '🟢 Active (7 days)', value: `${active7.length} (${engagement}%)`, inline: true },
        { name: '🆕 New Members', value: `Today: ${newToday} • 7 days: ${newWeek}`, inline: true },
        { name: '📚 Daily Check-ins', value: `${checkinsToday}`, inline: true },
        { name: '📈 Weekly Engagement', value: `${checkinsWeek} check-ins • ${xpWeek} XP`, inline: true },
        { name: '🏁 Active Challenges', value: `${activeChallenges}`, inline: true },
        { name: '🧠 Quiz', value: `${approvedQ} approved • ${draftQ} draft • ${quizzesWeek} attempts (this week)`, inline: false },
        { name: '🧩 LeetCode', value: `${lcLinked} linked • ${lcSolvesWeek} problems solved (this week)`, inline: false },
        { name: '🚩 Reported Accounts', value: `${reportedAccounts.length} accounts • ${openReports} open reports`, inline: true },
        { name: '⚠️ Warnings (7 days)', value: `${warningsWeek}`, inline: true }
      )
      .setFooter({ text: `Registered members: ${registered}` });

    await interaction.editReply({ embeds: [embed] });
  },
};
