const { Users } = require("../../../db");
const { BOT_CONFIG } = require("../../../utils/config.json");
const { findRegisteredUser } = require("../../../utils/userLookup");
const {
    addKarma,
    formatDuration,
    isJailed,
    release,
    remainingJailMs,
} = require("../../../utils/jailStore");

const BAIL_COST = 2000;

module.exports = {
    tags: ["games"],
    cmd: ["fianza", "bail", "paybail", "release-bail"],
    args: ["@usuario"],
    help: ["fianza"],
    allowJailed: true,
    exec: async (m, Moody) => {
        const payer = await findRegisteredUser(m.sender, Moody);
        if (!payer) {
            return m.reply("*No estás registrado en mi base de datos.*");
        }

        const requestedJid = m.mentionedJid?.[0] || m.quoted?.sender;
        const prisonerJid = requestedJid || m.sender;
        const prisoner = await findRegisteredUser(prisonerJid, Moody);
        if (!prisoner) {
            return m.reply("*Ese jugador no está registrado en mi base de datos.*");
        }
        if (!isJailed(prisoner.jid)) {
            return requestedJid
                ? m.reply("*Ese jugador no está en la cárcel.*")
                : m.reply("*No estás en la cárcel.*");
        }

        const symbol = BOT_CONFIG.MONEY_SYMBOL || "$";
        const moneyName = BOT_CONFIG.MONEY_NAME || "coins";
        const balance = Number(payer.user.balance) || 0;
        const pending = remainingJailMs(prisoner.jid);

        if (balance < BAIL_COST) {
            return m.reply(
                `La fianza cuesta ${symbol}${BAIL_COST.toLocaleString("en-US")} ${moneyName}.\n` +
                `Tu saldo es ${symbol}${balance.toLocaleString("en-US")} ${moneyName}.\n` +
                `Te faltan ${symbol}${(BAIL_COST - balance).toLocaleString("en-US")} ${moneyName}.`,
            );
        }

        await Users.update(payer.jid, { balance: balance - BAIL_COST });
        release(prisoner.jid);
        const karma = addKarma(prisoner.jid, -10);

        const texto =
            `*Fianza pagada:* ${symbol}${BAIL_COST.toLocaleString("en-US")} ${moneyName}.\n` +
            `@${prisoner.jid.split("@")[0]} quedó libre; le quedaban ${formatDuration(pending)} de condena.\n` +
            `Karma: ${karma}`;

        return Moody.sendMessage(m.chat, { text: texto, mentions: [prisoner.jid] }, { quoted: m });
    },
};