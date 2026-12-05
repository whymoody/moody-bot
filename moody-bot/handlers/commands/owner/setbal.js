const { Users } = require("../../../db");
const { BOT_CONFIG, MSG } = require("../../../utils/config.json");
const { milesToComas } = require("../../../utils/index");
const { isOwner } = require("../../../utils/isOwner");
const { findRegisteredUser, normalizeJid } = require("../../../utils/userLookup");

const MAX_BALANCE = 1e12;

module.exports = {
  tags: ["owner"],
  cmd: ["setbalance", "setbal"],
  args: ["@usuario", "cantidad"],
  help: ["setbalance"],
  exec: async (m, Moody, { args = [], prefix = ".", cmd = "setbal" } = {}) => {
    if (!(await isOwner(m, Moody))) {
      return m.reply("*Este comando solo puede utilizarlo el owner.*");
    }
    if (!m.isGroup) return m.reply(MSG.groupMsg);

    const targetJid = normalizeJid(
      m.mentionedJid?.[0] ||
      m.quoted?.sender ||
      m.quoted?.key?.participant ||
      ""
    );
    if (!targetJid) {
      return m.reply(
        `*Menciona al usuario o responde a su mensaje.*\n*Ejemplo:* ${prefix}${cmd} @usuario 50000`
      );
    }

    const amountText = args.filter((arg) => !arg.includes("@")).join("");
    const amountMatch = amountText.match(/^([+-]?)(\d+)$/);
    if (!amountMatch) {
      return m.reply(
        `*Ingresa una cantidad válida.*\n*Ejemplos:*\n` +
        `${prefix}${cmd} @usuario 50000 (fijar)\n` +
        `${prefix}${cmd} @usuario +500 (sumar)\n` +
        `${prefix}${cmd} @usuario -500 (restar)`
      );
    }

    const [, sign, digits] = amountMatch;
    const amount = Number(digits);
    if (!Number.isSafeInteger(amount) || amount > MAX_BALANCE) {
      return m.reply("*La cantidad ingresada no es válida.*");
    }

    try {
      const target = await findRegisteredUser(targetJid, Moody);
      if (!target) {
        return m.reply("*Ese usuario no está registrado en mi base de datos.*");
      }

      const current = Number(target.user.balance) || 0;
      let balance = amount;
      if (sign === "+") balance = current + amount;
      if (sign === "-") balance = Math.max(0, current - amount);

      if (balance > MAX_BALANCE) {
        return m.reply("*El saldo resultante es demasiado alto.*");
      }

      await Users.update(target.jid, { balance });

      const updated = await Users.get(target.jid);
      if (!updated?.id || Number(updated.balance) !== balance) {
        console.error("[SETBAL] La base no confirmó el cambio:", {
          jid: target.jid,
          esperado: balance,
          obtenido: updated?.balance,
        });
        return m.reply(
          "*No se pudo confirmar el cambio en la base de datos.*\n" +
          "*Verifica que el usuario esté registrado y vuelve a intentarlo.*"
        );
      }

      const name = await Moody.getName(target.jid).catch(() => target.jid.split("@")[0]);

      return Moody.sendMessage(
        m.chat,
        {
          text:
            `*Saldo modificado*\n\n` +
            `*Usuario:* ${name}\n` +
            `*Saldo anterior:* ${BOT_CONFIG.MONEY_SYMBOL}${milesToComas(current)}\n` +
            `*Nuevo saldo:* ${BOT_CONFIG.MONEY_SYMBOL}${milesToComas(balance)}\n\n` +
            `El dinero guardado en el banco no fue modificado.`,
          mentions: [target.jid],
        },
        { quoted: m }
      );
    } catch (err) {
      console.error("[SETBAL]", err);
      return m.reply(`*No se pudo modificar el saldo:* ${err.message}`);
    }
  },
};
