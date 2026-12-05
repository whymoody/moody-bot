const { findNote } = require("../../../utils/notesStore");

module.exports = {
    cmd: ["getnote", "listnote", "viewnote", "shownote"],
    help: ["getnote"],
    args: ["ID"],
    tags: ["tools"],
    exec: async (m, Moody, { args = [], prefix = "." } = {}) => {
        const id = Number.parseInt(args[0], 10);
        if (!Number.isInteger(id) || id <= 0) {
            return m.reply(`📄 Uso: ${prefix}getnote <ID>\nMira tus IDs con ${prefix}getnotes.`);
        }

        try {
            const note = findNote(m.sender, id);
            if (!note) return m.reply(`❌ No tienes una nota con el ID *${id}*.`);

            const date = note.createdAt ? new Date(note.createdAt) : null;
            const dateText = date && !Number.isNaN(date.getTime()) ? date.toLocaleString("es-ES") : "sin fecha";

            return m.reply(`📄 *Nota #${note.id}*\n_${dateText}_\n\n${note.text}`);
        } catch (error) {
            console.error("[GETNOTE]", error);
            return m.reply(`❌ No se pudo leer la nota: ${error.message}`);
        }
    }
};