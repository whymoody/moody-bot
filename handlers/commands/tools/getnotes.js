const { listNotes } = require("../../../utils/notesStore");

module.exports = {
    cmd: ["getnotes", "getallnotes", "listnotes", "mynotes", "viewnotes"],
    help: ["getnotes"],
    tags: ["tools"],
    exec: async (m, Moody, { prefix = "." } = {}) => {
        try {
            const notes = listNotes(m.sender);
            if (notes.length === 0) {
                return m.reply(`📭 No tienes notas guardadas.\nUsa *${prefix}addnote <texto>* para crear una.`);
            }

            const items = notes.map(note => {
                const preview = note.text.length > 50 ? `${note.text.slice(0, 50)}...` : note.text;
                return `*#${note.id}* - ${preview}`;
            });

            return m.reply(
                `📋 *Tus notas (${notes.length}):*\n\n${items.join("\n")}\n\n` +
                `> ${prefix}getnote <ID> para ver una\n> ${prefix}delnote <ID> para borrarla`,
            );
        } catch (error) {
            console.error("[GETNOTES]", error);
            return m.reply(`❌ No se pudieron leer las notas: ${error.message}`);
        }
    }
};