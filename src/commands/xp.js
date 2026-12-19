// ============================================================
// /xp give | remove | history  -  Sirf admins.
// Admin apne hisaab se kisi member ko XP de sakta hai (jaise kisi ki help karne,
// event jeetne ya koi achha kaam karne par) ya galti se diya XP wapas le sakta hai.
// Har change XPLog mein record hota hai (kisne, kitna, kyun), isliye hisaab saaf rehta hai.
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

// give aur remove ke options same hain
const addOptions = (s) =>
  s
    .addUserOption((o) => o.setName('user').setDescription('Kis member ka XP').setRequired(true))
    .addIntegerOption((o) => o.setName('amount').setDescription(`XP kitna (1-${max})`).setRequired(true).setMinValue(1).setMaxValue(max))
    .addStringOption((o) => o.setName('reason').setDescription('Wajah (sabko dikhegi)').setRequired(true).setMaxLength(200));

module.exports = {
  data: new SlashCommandBuilder()
    .setName('xp')
    .setDescription('Admin: kisi member ko XP do ya wapas lo')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) => addOptions(s.setName('give').setDescription('Member ko XP do')))
    .addSubcommand((s) => addOptions(s.setName('remove').setDescription('Member ka XP wapas lo')))
    .addSubcommand((s) =>
      s.setName('history').setDescription('Member ke manual XP changes dekho')
        .addUserOption((o) => o.setName('user').setDescription('Kis member ki history').setRequired(true))
    ),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;

    const sub = interaction.options.getSubcommand();
    const target = interaction.options.getUser('user');

    if (target.bot) {
      return interaction.reply({ content: '❌ Bots ko XP nahi diya ja sakta.', flags: ephemeral });
    }

    // ---------- HISTORY ----------
    if (sub === 'history') {
      const list = await XPLog.find({ discordId: target.id, source: 'manual' }).sort({ createdAt: -1 }).limit(10);
      if (!list.length) {
        return interaction.reply({ content: `<@${target.id}> ke liye koi manual XP change nahi hua.`, flags: ephemeral });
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

    // Admin khud ko XP nahi de sakta (misuse se bachne ke liye)
    if (sub === 'give' && target.id === interaction.user.id) {
      return interaction.reply({ content: '❌ Apne aap ko XP nahi de sakte. Kisi doosre admin se kehlo.', flags: ephemeral });
    }

    await getOrCreateUser(target); // member ne bot kabhi use nahi kiya ho tab bhi chalega

    // ---------- GIVE ----------
    if (sub === 'give') {
      const res = await awardXP(target.id, [
        { amount, reason: `Admin award: ${reason}`, source: 'manual', ref: interaction.user.id },
      ]);
      const info = getLevelInfo(res.xp);

      const embed = new EmbedBuilder()
        .setColor(0x2ecc71)
        .setTitle('🎁 XP Awarded')
        .setDescription(`<@${target.id}> ko **+${amount} XP** mila!\n📝 ${reason}`)
        .addFields(
          { name: 'Total XP', value: `${res.xp}`, inline: true },
          { name: 'Level', value: `${info.level}`, inline: true },
          { name: 'Given by', value: `<@${interaction.user.id}>`, inline: true }
        );
      if (res.leveledUp) embed.addFields({ name: '🆙 Level Up!', value: `Ab Level ${res.level}` });

      await sendModLog(interaction.client, embed);
      return interaction.reply({ content: `<@${target.id}>`, embeds: [embed], allowedMentions: { users: [target.id] } });
    }

    // ---------- REMOVE ----------
    const res = await deductXP(target.id, amount, `Admin deduction: ${reason}`, interaction.user.id);
    if (res.removed === 0) {
      return interaction.reply({ content: `ℹ️ <@${target.id}> ke paas abhi 0 XP hai, wapas lene ko kuch nahi.`, flags: ephemeral });
    }
    const info = getLevelInfo(res.xp);
    const embed = new EmbedBuilder()
      .setColor(0xe67e22)
      .setTitle('➖ XP Removed')
      .setDescription(`<@${target.id}> ka **${res.removed} XP** wapas liya gaya.\n📝 ${reason}`)
      .addFields(
        { name: 'Total XP', value: `${res.xp}`, inline: true },
        { name: 'Level', value: `${info.level}`, inline: true },
        { name: 'Removed by', value: `<@${interaction.user.id}>`, inline: true }
      );
    if (res.removed < amount) embed.setFooter({ text: `Sirf ${res.removed} XP the, isliye utna hi wapas liya (XP 0 se neeche nahi jata).` });

    await sendModLog(interaction.client, embed);
    await interaction.reply({ embeds: [embed] });
  },
};
