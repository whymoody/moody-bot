const { loadSettings, saveSettings } = require("../../../utils/settingsManager");
const { isOwner } = require("../../../utils/isOwner");
const { FONTS } = require("../../../utils/fontStyle");

module.exports = {
    cmd: ["setfont", "font"],
    help: ["setfont"],
    tags: ["owner"],
    owner: true,
    exec: async (m, Moody, { args = [], prefix = ".", cmd = "setfont" } = {}) => {
        if (!(await isOwner(m, Moody))) return m.reply("❌ Exclusivo del owner.");

        const text = args.join(" ").trim().toLowerCase();

        if (!text || text === "list") {
            return m.reply(`🎨 *Fuentes disponibles:*\n${Object.keys(FONTS).map(f => `• ${prefix}${cmd} ${f}`).join("\n")}\n\nUsa *reset* para volver a la normalidad.`);
        }
        if (!FONTS[text] && text !== "reset") return m.reply("❌ Esa fuente no existe. Usa `.setfont list`.");

        try {
            const settings = loadSettings();
            settings.FONT_STYLE = text === "reset" ? "" : text;
            saveSettings(settings);
            return m.reply(text === "reset"
                ? "✅ Fuente restablecida a la normalidad."
                : `✅ Fuente global guardada como: *${text}*`);
        } catch (error) {
            console.error("[SETFONT]", error);
            return m.reply(`❌ No se pudo guardar la fuente: ${error.message}`);
        }
    }
};