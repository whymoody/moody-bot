const { Users } = require("../../../db");
const {
    alignmentFor,
    formatDuration,
    getKarma,
    remainingJailMs,
} = require("../../../utils/jailStore");

module.exports = {
    tags: ["games"],
    cmd: ["jail", "jailstatus", "prison", "carcel"],
    args: ["@usuario"],
    help: ["carcel"],
    allowJailed: true,
    exec: async (m, Moody, { prefix = "." } = {}) => {
        const targetJid = m.mentionedJid?.[0] || m.quoted?.sender || m.sender;

        const target = await Users.get(targetJid);
        if (!target) {
            return m.reply("Ese jugador no está registrado en mi base de datos.");
        }

        const karma = getKarma(targetJid);
        const label = `@${targetJid.split("@")[0]}`;
        const remaining = remainingJailMs(targetJid);
        const details = `Karma: ${karma}\nAlineación: ${alignmentFor(karma)}`;

        const text = remaining > 0
            ? `${label} está en la cárcel.\nTiempo restante: ${formatDuration(remaining)}\n${details}\nPuede salir pagando con ${prefix}fianza.`
            : `${label} está libre.\n${details}`;

        return Moody.sendMessage(m.chat, { text, mentions: [targetJid] }, { quoted: m });
    },
};