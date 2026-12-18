// /warn - Admin: member ko warning do (database mein save + DM + mod log).
const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const Warning = require('../models/Warning');
const { requireAdmin } = require('../utils/permissions');
const { sendModLog } = require('../utils/modLog');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Admin: member ko warning do')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addUserOption((o) => o.setName('user').setDescription('Kise warn karna hai').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Wajah').setRequired(true).setMaxLength(300)),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;

    const target = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason');
    if (target.bot || target.id === interaction.user.id) {
      return interaction.reply({ content: '❌ Khud ko ya bot ko warn nahi kar sakte.', flags: MessageFlags.Ephemeral });
    }

    await Warning.create({ discordId: target.id, moderatorId: interaction.user.id, reason });
    const count = await Warning.countDocuments({ discordId: target.id });

    // DM (member ke DM band ho sakte hain, isliye error ignore)
    const dmOk = await target
      .send(`⚠️ Tumhe **${interaction.guild.name}** mein warning mili hai.\nWajah: ${reason}\nTotal warnings: ${count}`)
      .then(() => true)
      .catch(() => false);

    const embed = new EmbedBuilder()
      .setColor(0xf39c12)
      .setTitle('⚠️ Member Warned')
      .addFields(
        { name: 'Member', value: `<@${target.id}>`, inline: true },
        { name: 'Moderator', value: `<@${interaction.user.id}>`, inline: true },
        { name: 'Total Warnings', value: `${count}`, inline: true },
        { name: 'Reason', value: reason }
      )
      .setFooter({ text: dmOk ? 'Member ko DM bhej diya' : 'DM nahi ja paya (member ke DM band hain)' });
    if (count >= 3) embed.setDescription('🚨 3+ warnings ho chuki hain. `/mute` ya kisi action par vichar karo.');

    await sendModLog(interaction.client, embed);
    await interaction.reply({ embeds: [embed] });
  },
};
