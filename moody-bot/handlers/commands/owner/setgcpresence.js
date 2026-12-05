const { loadSettings, saveSettings } = require("../../../utils/settingsManager");
const { isOwner } = require("../../../utils/isOwner");

module.exports = {
    cmd: ["setgcpresence", "gcpresence"],
    help: ["setgcpresence"],
    tags: ["owner"],
    owner: true,
    exec: async (m, Moody, { args = [] } = {}) => {
        if (!(await isOwner(m, Moody))) return m.reply("Exclusivo del owner.");

        const valid = ["online", "offline", "typing", "recording", "off", "escribiendo", "grabando"];
        const val = args.join(" ").trim().toLowerCase();
        if (!val || !valid.includes(val)) return m.reply(`Opciones válidas: ${valid.join(", ")}`);

        try {
            const settings = loadSettings();
            settings.GC_PRESENCE = val;
            saveSettings(settings);
            const scopeNote = ["online", "offline"].includes(val)
                ? "\n*Nota:* online/offline afecta la cuenta completa de WhatsApp."
                : "";
            return m.reply(`Presencia en *Grupos* establecida: *${val.toUpperCase()}*.${scopeNote}`);
        } catch (error) {
            console.error("[SETGCPRESENCE]", error);
            return m.reply(`No se pudo guardar la presencia: ${error.message}`);
        }
    }
};