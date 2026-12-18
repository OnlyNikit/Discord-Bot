// ============================================================
// /challenge list | join | progress  -  Community challenges.
// Challenge admin banata hai (/challengeadmin). Join karne ke baad har matching
// /checkin khud progress badhata hai.
// ============================================================
const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { isValidObjectId } = require('mongoose');
const config = require('../config');
const Challenge = require('../models/Challenge');
const ChallengeEntry = require('../models/ChallengeEntry');
const CheckIn = require('../models/CheckIn');
const { getOrCreateUser } = require('../utils/userHelper');
const { getDateKey } = require('../utils/dates');
const { progressBar } = require('../utils/levels');

const ephemeral = MessageFlags.Ephemeral;
const activeFilter = () => ({ active: true, endDate: { $gte: getDateKey() } });

module.exports = {
  data: new SlashCommandBuilder()
    .setName('challenge')
    .setDescription('Community challenges')
    .addSubcommand((s) => s.setName('list').setDescription('Chal rahe challenges dekho'))
    .addSubcommand((s) =>
      s.setName('join').setDescription('Challenge join karo')
        .addStringOption((o) => o.setName('challenge').setDescription('Kaun sa challenge').setRequired(true).setAutocomplete(true))
    )
    .addSubcommand((s) => s.setName('progress').setDescription('Apne challenges ka progress')),

  async autocomplete(interaction) {
    const list = await Challenge.find(activeFilter()).limit(25);
    await interaction.respond(list.map((c) => ({ name: c.name.slice(0, 100), value: String(c._id) })));
  },

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const discordId = interaction.user.id;
    await getOrCreateUser(interaction.user);

    // ---------- LIST ----------
    if (sub === 'list') {
      const list = await Challenge.find(activeFilter()).sort({ endDate: 1 }).limit(10);
      if (!list.length) return interaction.reply({ content: 'Abhi koi active challenge nahi hai. Jald aayega! 🏁', flags: ephemeral });

      const mine = new Set((await ChallengeEntry.find({ discordId, challengeId: { $in: list.map((c) => c._id) } })).map((e) => String(e.challengeId)));
      const counts = await ChallengeEntry.aggregate([
        { $match: { challengeId: { $in: list.map((c) => c._id) } } },
        { $group: { _id: '$challengeId', n: { $sum: 1 } } },
      ]);
      const countMap = new Map(counts.map((c) => [String(c._id), c.n]));

      const lines = list.map((c) =>
        `${mine.has(String(c._id)) ? '✅' : '🏁'} **${c.name}**\n` +
        `${c.description ? c.description + '\n' : ''}` +
        `Track: ${c.track} • ${c.targetDays} check-in days • ${c.endDate} tak • 👥 ${countMap.get(String(c._id)) || 0} • +${config.xp.challengeComplete} XP`
      );
      return interaction.reply({
        embeds: [new EmbedBuilder().setTitle('🏁 Active Challenges').setColor(0xe67e22).setDescription(lines.join('\n\n')).setFooter({ text: '/challenge join se shamil ho jao' })],
      });
    }

    // ---------- JOIN ----------
    if (sub === 'join') {
      const id = interaction.options.getString('challenge');
      if (!isValidObjectId(id)) return interaction.reply({ content: '❌ List mein se challenge chuno.', flags: ephemeral });

      const challenge = await Challenge.findOne({ _id: id, ...activeFilter() });
      if (!challenge) return interaction.reply({ content: '❌ Ye challenge nahi mila ya khatam ho chuka hai.', flags: ephemeral });

      const today = getDateKey();
      // Agar aaj ka matching check-in pehle ho chuka hai toh wo bhi gino
      const todayCheckIn = await CheckIn.findOne({ discordId, dateKey: today });
      const counts = todayCheckIn && (challenge.track === 'Any' || challenge.track === todayCheckIn.track);

      try {
        await ChallengeEntry.create({ challengeId: challenge._id, discordId, days: counts ? [today] : [] });
      } catch (err) {
        if (err.code === 11000) return interaction.reply({ content: '✅ Tum ye challenge pehle hi join kar chuke ho.', flags: ephemeral });
        throw err;
      }
      return interaction.reply({
        content: `🏁 ${interaction.user} ne **${challenge.name}** join kiya! Ab roz \`/checkin\` karo${challenge.track === 'Any' ? '' : ` (track: ${challenge.track})`}.`,
      });
    }

    // ---------- PROGRESS ----------
    const entries = await ChallengeEntry.find({ discordId }).sort({ createdAt: -1 }).limit(8).populate('challengeId');
    const valid = entries.filter((e) => e.challengeId);
    if (!valid.length) return interaction.reply({ content: 'Tumne abhi koi challenge join nahi kiya. `/challenge list` dekho!', flags: ephemeral });

    const lines = valid.map((e) => {
      const c = e.challengeId;
      const count = Math.min(e.days.length, c.targetDays);
      const state = e.completed ? '✅ Complete' : c.endDate < getDateKey() || !c.active ? '⌛ Khatam' : '🟢 Chal raha hai';
      return `**${c.name}** — ${state}\n${progressBar(count, c.targetDays)} ${count}/${c.targetDays} days`;
    });
    await interaction.reply({ embeds: [new EmbedBuilder().setTitle('🏁 Your Challenges').setColor(0xe67e22).setDescription(lines.join('\n\n'))] });
  },
};
