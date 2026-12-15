// ============================================================
// userHelper.js  -  User ka record dhundo, na mile toh bana do.
// ============================================================
const User = require('../models/User');

async function getOrCreateUser(discordUser) {
  let user = await User.findOne({ discordId: discordUser.id });
  if (!user) {
    user = await User.create({
      discordId: discordUser.id,
      username: discordUser.username,
    });
  }
  return user;
}

module.exports = { getOrCreateUser };
