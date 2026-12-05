const { loadSettings, saveSettings } = require("../../../utils/settingsManager");
const { isOwner } = require("../../../utils/isOwner");

module.exports = {
    cmd: ["dmpresence"],
    help: ["dmpresence"],
    tags: ["owner"],
    owner: true,
    exec: async (m, Moody, { args = [] } = {}) => {
        if (!(await isOwner(m, Moody))) return m.reply("❌ Exclusivo del owner.");

        const valid = ["online", "offline", "typing", "recording", "off"];
        const val = args.join(" ").trim().toLowerCase();
        if (!val || !valid.includes(val)) return m.reply(`❌ Opciones válidas: ${valid.join(", ")}`);

        try {
            const settings = loadSettings();
            settings.DM_PRESENCE = val;
            saveSettings(settings);
            const scopeNote = ["online", "offline"].includes(val)
                ? "\n*Nota:* online/offline afecta la cuenta completa de WhatsApp."
                : "";
            return m.reply(`✅ Presencia en *Privados* establecida: *${val.toUpperCase()}*.${scopeNote}`);
        } catch (error) {
            console.error("[DMPRESENCE]", error);
            return m.reply(`❌ No se pudo guardar la presencia: ${error.message}`);
        }
    }
};