const moment = require("moment-timezone");

module.exports = {
    cmd: ["timezone", "timein", "citytime", "tzone"],
    help: ["timezone"],
    tags: ["tools"],
    exec: async (m, Moody, { args = [] } = {}) => {
        const q = args.join(" ").trim();
        if (!q) return m.reply("❌ Uso: .timezone <ciudad>\nEjemplo: .timezone Tokyo");

        const normalizedQuery = q.toLowerCase().replace(/\s+/g, "_");
        const zones = moment.tz.names();
        const exact = zones.find(zone => zone.toLowerCase() === normalizedQuery);
        const matches = exact
            ? [exact]
            : zones.filter(zone => zone.toLowerCase().includes(normalizedQuery));

        if (matches.length === 0) {
            return m.reply(`❌ Zona horaria no encontrada para *${q}*. Usa una zona como *America/Lima* o *Asia/Tokyo*.`);
        }
        if (matches.length > 1) {
            return m.reply(`❌ Hay varias coincidencias para *${q}*. Especifica una zona IANA, por ejemplo:\n${matches.slice(0, 8).join("\n")}`);
        }

        const zone = matches[0];
        const time = moment().tz(zone);
        await m.reply(
            `🕐 *Hora en ${q}*\n\n⏰ *${time.format("HH:mm:ss")}*\n📅 ${time.locale("es").format("dddd, D [de] MMMM [de] YYYY")}\n🌍 Zona horaria: ${zone}\n🔢 UTC: ${time.format("Z")}`,
        );
    }
};