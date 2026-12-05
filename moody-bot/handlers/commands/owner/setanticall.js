const { loadSettings, saveSettings } = require("../../../utils/settingsManager");
const { isOwner } = require("../../../utils/isOwner");

module.exports = {
    cmd: ["setanticall", "anticall"],
    help: ["setanticall"],
    tags: ["owner"],
    owner: true,
    exec: async (m, Moody, { args = [] } = {}) => {
        if (!(await isOwner(m, Moody))) return m.reply("Exclusivo del owner.");

        const valid = ["on", "off", "block", "decline"];
        const val = args.join(" ").trim().toLowerCase();
        if (!val || !valid.includes(val)) return m.reply(`Opciones válidas: on, off, block, decline`);

        try {
            const settings = loadSettings();
            settings.ANTICALL = val;
            saveSettings(settings);
            const descriptions = {
                on: "rechazar llamadas entrantes",
                off: "permitir llamadas entrantes",
                decline: "rechazar llamadas entrantes",
                block: "rechazar y bloquear al llamante",
            };
            return m.reply(`Anticall activado: *${descriptions[val]}*`);
        } catch (error) {
            console.error("[SETANTICALL]", error);
            return m.reply(`No se pudo guardar anticall: ${error.message}`);
        }
    }
};