const { loadNotes } = require("../../../utils/settingsManager");
const { isOwner } = require("../../../utils/isOwner");

module.exports = {
    cmd: ["allnotes"],
    help: ["allnotes"],
    tags: ["owner"],
    owner: true,
    exec: async (m, Moody) => {
        if (!(await isOwner(m, Moody))) return m.reply("❌ Exclusivo del owner.");

        try {
            const notes = loadNotes();
            if (notes.length === 0) return m.reply("📭 No hay notas guardadas.");

            const msg = notes.map(note =>
                `🆔 ID: ${note.id} | 👤 @${String(note.user || "").split("@")[0]}\n📝 ${note.text || ""}`,
            ).join("\n\n");
            const mentions = [...new Set(notes.map(note => note.user).filter(Boolean))];
            return m.reply(`📋 *TODAS LAS NOTAS*\n\n${msg}`, m.chat, { mentions });
        } catch (error) {
            console.error("[ALLNOTES]", error);
            return m.reply(`❌ No se pudieron leer las notas: ${error.message}`);
        }
    }
};