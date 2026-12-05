const { loadSettings, saveSettings } = require("../../../utils/settingsManager");
const { isOwner } = require("../../../utils/isOwner");

module.exports = {
    cmd: ["setpmpermit", "pmpermit"],
    help: ["setpmpermit"],
    tags: ["owner"],
    owner: true,
    exec: async (m, Moody, { args = [] } = {}) => {
        if (!(await isOwner(m, Moody))) return m.reply("❌ Exclusivo del owner.");

        const val = args.join(" ").trim().toLowerCase();
        if (!["on", "off"].includes(val)) return m.reply("❌ Usa: on u off");

        try {
            const settings = loadSettings();
            settings.PMPERMIT = val === "on" ? "true" : "false";
            saveSettings(settings);
            return m.reply(`✅ PM Permit guardado como: *${val.toUpperCase()}*`);
        } catch (error) {
            console.error("[SETPMPERMIT]", error);
            return m.reply(`❌ No se pudo guardar PM Permit: ${error.message}`);
        }
    }
};