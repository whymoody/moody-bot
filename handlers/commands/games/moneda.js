module.exports = {
    cmd: ["moneda", "caraocruz"],
    help: ["moneda"],
    tags: ["games"],
    exec: async (m, Moody) => {
        const result = Math.random() < 0.5 ? "CARA" : "CRUZ";
        await m.reply(`*Lanzamiento de moneda:* *${result}*\n${result === "CARA" ? "👑" : "💿"}`);
    }
};