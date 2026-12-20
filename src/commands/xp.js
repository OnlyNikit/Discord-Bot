// ============================================================
// /xp give | remove | history  -  Admins only.
// An admin can give a member XP at their own discretion (for helping someone,
// winning an event, doing something great) or take back XP that was given by mistake.
// Every change is recorded in the XPLog (who, how much, why), so the numbers stay clear.
// ============================================================
const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const config = require('../config');
const XPLog = require('../models/XPLog');
const { requireAdmin } = require('../utils/permissions');
const { getOrCreateUser } = require('../utils/userHelper');
const { awardXP, deductXP } = require('../services/xpService');
const { getLevelInfo } = require('../utils/levels');
const { sendModLog } = require('../utils/modLog');

const max = config.xp.manualMax;
const ephemeral = MessageFlags.Ephemeral;

// The options of give and remove are the same
const addOptions = (s) =>
  s
    .addUserOption((o) => o.setName('user').setDescription('Whose XP').setRequired(true))
    .addIntegerOption((o) => o.setName('amount').setDescription(`How much XP (1-${max})`).setRequired(true).setMinValue(1).setMaxValue(max))
    .addStringOption((o) => o.setName('reason').setDescription('Reason (everyone can see it)').setRequired(true).setMaxLength(200));

module.exports = {
  data: new SlashCommandBuilder()
    .setName('xp')
    .setDescription('Admin: give XP to a member or take it back')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) => addOptions(s.setName('give').setDescription('Give XP to a member')))
    .addSubcommand((s) => addOptions(s.setName('remove').setDescription('Take XP back from a member')))
    .addSubcommand((s) =>
      s.setName('history').setDescription("See a member's manual XP changes")
        .addUserOption((o) => o.setName('user').setDescription('Whose history').setRequired(true))
    ),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;

    const sub = interaction.options.getSubcommand();
    const target = interaction.options.getUser('user');

    if (target.bot) {
      return interaction.reply({ content: '❌ XP cannot be given to bots.', flags: ephemeral });
    }

    // ---------- HISTORY ----------
    if (sub === 'history') {
      const list = await XPLog.find({ discordId: target.id, source: 'manual' }).sort({ createdAt: -1 }).limit(10);
      if (!list.length) {
        return interaction.reply({ content: `There has been no manual XP change for <@${target.id}>.`, flags: ephemeral });
      }
      const lines = list.map((l) => {
        const date = new Date(l.createdAt).toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata' });
        return `• ${date} — **${l.amount > 0 ? '+' : ''}${l.amount} XP** — ${l.reason} (by <@${l.ref}>)`;
      });
      return interaction.reply({
        embeds: [new EmbedBuilder().setColor(0x95a5a6).setTitle(`🧾 Manual XP history: ${target.username}`).setDescription(lines.join('\n'))],
        flags: ephemeral,
      });
    }

    const amount = interaction.options.getInteger('amount');
    const reason = interaction.options.getString('reason');

    // An admin cannot give XP to themselves (to prevent misuse)
    if (sub === 'give' && target.id === interaction.user.id) {
      return interaction.reply({ content: '❌ You cannot give XP to yourself. Ask another admin.', flags: ephemeral });
    }

    await getOrCreateUser(target); // works even if the member has never used the bot

    // ---------- GIVE ----------
    if (sub === 'give') {
      const res = await awardXP(target.id, [
        { amount, reason: `Admin award: ${reason}`, source: 'manual', ref: interaction.user.id },
      ]);
      const info = getLevelInfo(res.xp);

      const embed = new EmbedBuilder()
        .setColor(0x2ecc71)
        .setTitle('🎁 XP Awarded')
        .setDescription(`<@${target.id}> received **+${amount} XP**!\n📝 ${reason}`)
        .addFields(
          { name: 'Total XP', value: `${res.xp}`, inline: true },
          { name: 'Level', value: `${info.level}`, inline: true },
          { name: 'Given by', value: `<@${interaction.user.id}>`, inline: true }
        );
      if (res.leveledUp) embed.addFields({ name: '🆙 Level Up!', value: `Now Level ${res.level}` });

      await sendModLog(interaction.client, embed);
      return interaction.reply({ content: `<@${target.id}>`, embeds: [embed], allowedMentions: { users: [target.id] } });
    }

    // ---------- REMOVE ----------
    const res = await deductXP(target.id, amount, `Admin deduction: ${reason}`, interaction.user.id);
    if (res.removed === 0) {
      return interaction.reply({ content: `ℹ️ <@${target.id}> has 0 XP right now, so there is nothing to take back.`, flags: ephemeral });
    }
    const info = getLevelInfo(res.xp);
    const embed = new EmbedBuilder()
      .setColor(0xe67e22)
      .setTitle('➖ XP Removed')
      .setDescription(`**${res.removed} XP** was taken back from <@${target.id}>.\n📝 ${reason}`)
      .addFields(
        { name: 'Total XP', value: `${res.xp}`, inline: true },
        { name: 'Level', value: `${info.level}`, inline: true },
        { name: 'Removed by', value: `<@${interaction.user.id}>`, inline: true }
      );
    if (res.removed < amount) embed.setFooter({ text: `Only ${res.removed} XP was available, so only that much was taken back (XP never goes below 0).` });

    await sendModLog(interaction.client, embed);
    await interaction.reply({ embeds: [embed] });
  },
};
