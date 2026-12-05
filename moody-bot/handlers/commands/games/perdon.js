const { findRegisteredUser } = require("../../../utils/userLookup");
const { canModerate } = require("../../../utils/groupRole");
const {
    addKarma,
    formatDuration,
    isJailed,
    release,
    remainingJailMs,
} = require("../../../utils/jailStore");

module.exports = {
    tags: ["games"],
    cmd: ["pardon", "perdonar", "freeplayer", "release-player"],
    args: ["@usuario"],
    help: ["perdonar"],
    exec: async (m, Moody) => {
        if (!(await canModerate(m, Moody))) {
            return m.reply("*Solo un administrador del grupo o el owner pueden perdonar.*");
        }

        const requestedJid = m.mentionedJid?.[0] || m.quoted?.sender;
        if (!requestedJid) {
            return m.reply("*Menciona o responde al jugador que quieres perdonar.*");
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
            return m.reply("*No puedes perdonarte a ti mismo.*");
        }
        if (!isJailed(target.jid)) {
            return m.reply("*Ese jugador no está en la cárcel.*");
        }

        const pending = remainingJailMs(target.jid);
        release(target.jid);
        const officerKarma = addKarma(m.sender, 20);
        const targetKarma = addKarma(target.jid, 10);

        return Moody.sendMessage(
            m.chat,
            {
                text:
                    `*Perdón concedido*\n` +
                    `@${target.jid.split("@")[0]} quedó libre. Le restaban ${formatDuration(pending)}.\n` +
                    `Tu karma: ${officerKarma}\n` +
                    `Su karma: ${targetKarma}`,
                mentions: [target.jid],
            },
            { quoted: m },
        );
    },
};