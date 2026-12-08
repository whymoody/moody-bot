const { updateNote, MAX_NOTE_LENGTH } = require("../../../utils/notesStore");

module.exports = {
    cmd: ["updatenote", "editnote", "modifynote"],
    help: ["updatenote"],
    args: ["ID", "texto"],
    tags: ["tools"],
    exec: async (m, Moody, { args = [], prefix = "." } = {}) => {
        const id = Number.parseInt(args[0], 10);
        const text = args.slice(1).join(" ").trim() || String(m.quoted?.text || "").trim();

        if (!Number.isInteger(id) || id <= 0) {
            return m.reply(`✏️ Uso: ${prefix}updatenote <ID> <nuevo texto>`);
        }
        if (!text) {
            return m.reply(`✏️ Escribe el nuevo texto: ${prefix}updatenote <ID> <nuevo texto>`);
        }
        if (text.length > MAX_NOTE_LENGTH) {
            return m.reply(`❌ La nota no puede superar ${MAX_NOTE_LENGTH} caracteres.`);
        }

        try {
            const note = updateNote(m.sender, id, text);
            if (!note) return m.reply(`❌ No tienes una nota con el ID *${id}*.`);
            return m.reply(`✏️ Nota *#${note.id}* actualizada.`);
        } catch (error) {
            console.error("[UPDATENOTE]", error);
            return m.reply(`❌ No se pudo actualizar la nota: ${error.message}`);
        }
    }
};