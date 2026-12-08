const { findRegisteredUser } = require("../../../utils/userLookup");
const { canModerate } = require("../../../utils/groupRole");
const {
    addKarma,
    formatDuration,
    getKarma,
    isJailed,
    jail,
    markArrestUsed,
    remainingArrestCooldownMs,
    remainingJailMs,
} = require("../../../utils/jailStore");

const ARREST_COOLDOWN_MS = 60 * 60 * 1000;
const JAIL_DURATION_MS = 5 * 60 * 60 * 1000;
const MAX_ALLOWED_KARMA = 100;

module.exports = {
    tags: ["games"],
    cmd: ["arrest", "detain", "imprison", "arrestar"],
    args: ["@usuario"],
    help: ["arrestar"],
    exec: async (m, Moody) => {
        if (!(await canModerate(m, Moody))) {
            return m.reply("*Solo un administrador del grupo o el owner pueden arrestar.*");
        }

        const requestedJid = m.mentionedJid?.[0] || m.quoted?.sender;
        if (!requestedJid) {
            return m.reply("*Menciona o responde al jugador que quieres arrestar.*");
        }

        const officer = await findRegisteredUser(m.sender, Moody);
        if (!officer) {
            return m.reply("*No estás registrado en mi base de datos.*");
        }

        const target = await findRegisteredUser(requestedJid, Moody);
        if (!target) {
            return m.reply("*Ese jugador no está registrado en mi base de datos.*");
        }
        if (target.jid === officer.jid) {
            return m.reply("*No puedes arrestarte a ti mismo.*");
        }
        if (isJailed(target.jid)) {
            return m.reply(`*Ese jugador ya está en la cárcel.*\nLe restan ${formatDuration(remainingJailMs(target.jid))}.`);
        }

        const targetKarma = getKarma(target.jid);
        if (targetKarma <= MAX_ALLOWED_KARMA) {
            return m.reply(
                `*Solo se puede arrestar a quien supere ${MAX_ALLOWED_KARMA} de karma.*\n` +
                `Karma del jugador: ${targetKarma}`,
            );
        }

        const cooldown = remainingArrestCooldownMs(m.sender, ARREST_COOLDOWN_MS);
        if (cooldown > 0) {
            return m.reply(`*Debes esperar ${formatDuration(cooldown)} para volver a arrestar.*`);
        }

        jail(target.jid, JAIL_DURATION_MS);
        addKarma(m.sender, 20);
        addKarma(target.jid, -30);
        markArrestUsed(m.sender);

        return Moody.sendMessage(
            m.chat,
            {
                text:
                    `*Arresto realizado*\n` +
                    `Oficial: ${m.pushName || m.sender.split("@")[0]}\n` +
                    `Detenido: @${target.jid.split("@")[0]}\n` +
                    `Duración: ${formatDuration(JAIL_DURATION_MS)}\n` +
                    `Tu karma: ${getKarma(m.sender)}\n` +
                    `Su karma: ${getKarma(target.jid)}`,
                mentions: [target.jid],
            },
            { quoted: m },
        );
    },
};