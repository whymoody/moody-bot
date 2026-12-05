const { loadNotes, saveNotes } = require("../../../utils/settingsManager");
const { isOwner } = require("../../../utils/isOwner");

module.exports = {
    cmd: ["admindelnote"],
    help: ["admindelnote"],
    tags: ["owner"],
    owner: true,
    exec: async (m, Moody, { args = [], prefix = "." } = {}) => {
        if (!(await isOwner(m, Moody))) return m.reply("❌ Exclusivo del owner.");

        if (!/^\d+$/.test(args[0] || "")) return m.reply(`❌ Usa: ${prefix}admindelnote <ID>`);
        const id = Number(args[0]);

        try {
            const notes = loadNotes();
            const filteredNotes = notes.filter(note => note.id !== id);

            if (filteredNotes.length === notes.length) return m.reply("❌ Nota no encontrada.");
            saveNotes(filteredNotes);
            return m.reply(`✅ Nota con ID ${id} eliminada.`);
        } catch (error) {
            console.error("[ADMINDELNOTE]", error);
            return m.reply(`❌ No se pudo eliminar la nota: ${error.message}`);
        }
    }
};