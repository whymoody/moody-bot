const { groupManage, Users } = require("../../../db");
const { BOT_CONFIG, MSG } = require("../../../utils/config.json");
const { milesToComas } = require("../../../utils/index");
const { findRegisteredUser } = require("../../../utils/userLookup");
const { addKarma, formatDuration, remainingJailMs } = require("../../../utils/jailStore");

const KARMA_PERCENT = 10;

module.exports = {
  tags: ["games"],
  cmd: ["robar", "rob"],
  args: ["@usuario"],
  help: ["robar"],
  exec: async (m, Moody) => {
    if (!m.isGroup) return m.reply(MSG.groupMsg);

    const group = await groupManage.get(m.chat);
    if (!group?.games) {
      return m.reply("*Los minijuegos están desactivados en este grupo.*");
    }

    const jailed = remainingJailMs(m.sender);
    if (jailed > 0) {
      return m.reply(
        `*Estás en la cárcel y no puedes robar.*\nTe quedan ${formatDuration(jailed)} de condena.\nPuedes salir pagando con *.fianza*.`,
      );
    }

    const requestedJid = m.quoted?.sender || m.mentionedJid?.[0];
    if (!requestedJid) {
      return m.reply("*Menciona o responde al mensaje de la persona a quien quieres robar.*");
    }

    const robberTarget = await findRegisteredUser(m.sender, Moody);
    if (!robberTarget) {
      return m.reply("*No estás registrado en mi base de datos.*");
    }

    const victimTarget = await findRegisteredUser(requestedJid, Moody);
    if (!victimTarget) {
      return m.reply("*Esa persona no está registrada en mi base de datos.*");
    }
    if (robberTarget.jid === victimTarget.jid) {
      return m.reply("*No puedes robarte a ti mismo.*");
    }

    const targetBalance = Math.max(0, Number(victimTarget.user.balance) || 0);
    if (targetBalance < 1) {
      return m.reply("*Esa persona es demasiado pobre para ser robada.*");
    }

    const percentage = Math.floor(Math.random() * 21) + 10;
    const amount = Math.max(1, Math.floor((targetBalance * percentage) / 100));
    const robberBalance = (Number(robberTarget.user.balance) || 0) + amount;

    await Users.update(victimTarget.jid, { balance: targetBalance - amount });
    await Users.update(robberTarget.jid, { balance: robberBalance });

    const karmaGanado = Math.max(1, Math.round((amount * KARMA_PERCENT) / 100));
    let karmaTotal = null;
    try {
      karmaTotal = addKarma(m.sender, karmaGanado);
    } catch (error) {
      console.error("[ROB] No se pudo actualizar el karma:", error);
    }

    const karmaLine = karmaTotal === null
      ? ""
      : `\n*Karma ganado:* +${karmaGanado} (total ${karmaTotal})`;

    return Moody.sendMessage(
      m.chat,
      {
        text:
          `*Robo realizado*\nLe robaste *${BOT_CONFIG.MONEY_SYMBOL}${milesToComas(amount)}* ${BOT_CONFIG.MONEY_NAME} a *${await Moody.getName(victimTarget.jid)}*.\n\n` +
          `*Tu saldo:* ${BOT_CONFIG.MONEY_SYMBOL}${milesToComas(robberBalance)}` +
          karmaLine,
        mentions: [victimTarget.jid],
      },
      { quoted: m },
    );
  },
};
