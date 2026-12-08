const { addNote, MAX_NOTE_LENGTH } = require("../../../utils/notesStore");

module.exports = {
    cmd: ["addnote", "newnote", "makenote", "createnote"],
    help: ["addnote"],
    args: ["texto"],
    tags: ["tools"],
    exec: async (m, Moody, { args = [], prefix = ".", cmd = "addnote" } = {}) => {
        const text = args.join(" ").trim() || String(m.quoted?.text || "").trim();

        if (!text) {
            return m.reply(`📝 Uso: ${prefix}${cmd} <texto>\nTambién puedes responder a un mensaje usando ${prefix}${cmd}.`);
        }
        if (text.length > MAX_NOTE_LENGTH) {
            return m.reply(`❌ La nota no puede superar ${MAX_NOTE_LENGTH} caracteres.`);
        }

        try {
            const note = addNote(m.sender, text);
            const preview = note.text.length > 40 ? `${note.text.slice(0, 40)}...` : note.text;
            return m.reply(`📝 *Nota #${note.id} guardada:*\n${preview}`);
        } catch (error) {
            console.error("[ADDNOTE]", error);
            return m.reply(`❌ No se pudo guardar la nota: ${error.message}`);
        }
    }
};