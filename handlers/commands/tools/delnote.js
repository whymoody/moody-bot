const { removeNote } = require("../../../utils/notesStore");

module.exports = {
    cmd: ["delnote", "deletenote", "removenote", "rmnote"],
    help: ["delnote"],
    args: ["ID"],
    tags: ["tools"],
    exec: async (m, Moody, { args = [], prefix = "." } = {}) => {
        const id = Number.parseInt(args[0], 10);
        if (!Number.isInteger(id) || id <= 0) {
            return m.reply(`🗑️ Uso: ${prefix}delnote <ID>\nMira tus IDs con ${prefix}getnotes.`);
        }

        try {
            const deleted = removeNote(m.sender, id);
            if (!deleted) return m.reply(`❌ No tienes una nota con el ID *${id}*.`);
            return m.reply(`🗑️ Nota *#${id}* eliminada.`);
        } catch (error) {
            console.error("[DELNOTE]", error);
            return m.reply(`❌ No se pudo eliminar la nota: ${error.message}`);
        }
    }
};