const { loadNotes, saveNotes } = require("../../../utils/settingsManager");
const { isOwner } = require("../../../utils/isOwner");

module.exports = {
    cmd: ["adminupdatenote"],
    help: ["adminupdatenote"],
    tags: ["owner"],
    owner: true,
    exec: async (m, Moody, { args = [], prefix = "." } = {}) => {
        if (!(await isOwner(m, Moody))) return m.reply("❌ Exclusivo del owner.");

        if (!/^\d+$/.test(args[0] || "")) return m.reply(`❌ Usa: ${prefix}adminupdatenote <ID> <nuevo texto>`);
        const id = Number(args[0]);
        const newText = args.slice(1).join(" ");

        if (!newText) return m.reply(`❌ Usa: ${prefix}adminupdatenote <ID> <nuevo texto>`);
        try {
            const notes = loadNotes();
            const index = notes.findIndex(note => note.id === id);
            if (index === -1) return m.reply("❌ Nota no encontrada.");

            notes[index].text = newText;
            saveNotes(notes);
            return m.reply(`✅ Nota con ID ${id} actualizada.`);
        } catch (error) {
            console.error("[ADMINUPDATENOTE]", error);
            return m.reply(`❌ No se pudo actualizar la nota: ${error.message}`);
        }
    }
};