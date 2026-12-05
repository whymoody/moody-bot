
const { BOT_CONFIG, MSG } = require("../../../utils/config.json");
const { milesToComas } = require("../../../utils/index");
const { findRegisteredUser } = require("../../../utils/userLookup");

module.exports = {
  tags: ["games"],
  cmd: ["balance", "saldo", "bal"],
  args: ["@usuario"],
  help: ["balance"],
  exec: async (m, Moody) => {
    if (!m.isGroup) return m.reply(MSG.groupMsg);

    const requestedJid = m.mentionedJid?.[0] || m.quoted?.sender;
    if (!requestedJid) {
      return m.reply(
        "*Menciona a un usuario o responde a su mensaje para consultar su saldo.*"
      );
    }

    try {
      const target = await findRegisteredUser(requestedJid, Moody);
      if (!target) {
        return m.reply("*Ese usuario no está registrado en mi base de datos.*");
      }

      const balance = Number(target.user.balance) || 0;
      const bank = Number(target.user.bank) || 0;
      const total = balance + bank;
      const name = await Moody.getName(target.jid).catch(() => target.jid.split("@")[0]);

      return Moody.sendMessage(
        m.chat,
        {
          text:
            `*SALDO DE ${name}*\n\n` +
            `*Dinero disponible:* ${BOT_CONFIG.MONEY_SYMBOL}${milesToComas(balance)}\n` +
            `*Dinero en el banco:* ${BOT_CONFIG.MONEY_SYMBOL}${milesToComas(bank)}\n` +
            `*Total:* ${BOT_CONFIG.MONEY_SYMBOL}${milesToComas(total)}`,
          mentions: [requestedJid],
        },
        { quoted: m }
      );
    } catch (err) {
      console.error("[BAL]", err);
      return m.reply(`*No se pudo consultar el saldo:* ${err.message}`);
    }
  },
};
