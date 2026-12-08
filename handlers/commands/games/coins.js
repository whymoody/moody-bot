const { groupManage } = require("../../../db");
const MSG_CNG = require("../../../utils/config.json");
const { milesToComas } = require("../../../utils/index");
const { findRegisteredUser } = require("../../../utils/userLookup");

module.exports = {
  tags: ["games"],
  cmd: ["balance", "bal", "coins"],
  help: ["coins"],
  exec: async (m, Moody) => {
    if (!m.isGroup) return m.reply(MSG_CNG.MSG.groupMsg);

    const group_db = await groupManage.get(m.chat);
    if (!group_db?.games) {
      return m.reply("*🚩 Los minijuegos fueron desactivados en este grupo.*");
    }

    const target = await findRegisteredUser(m.sender, Moody);
    if (!target) {
      return m.reply("*🚩 No estas registrado en mi base de datos.*");
    }

    return Moody.sendMessage(
      m.chat,
      {
        text: `🌾Tienes *${MSG_CNG.BOT_CONFIG.MONEY_SYMBOL} ${milesToComas(target.user.balance) || 0}* ${MSG_CNG.BOT_CONFIG.MONEY_NAME} y *${milesToComas(target.user.xp) || 0}* xp`,
      },
      { quoted: m },
    );
  },
};
