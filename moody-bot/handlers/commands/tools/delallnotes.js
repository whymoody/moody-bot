const { clearNotes } = require("../../../utils/notesStore");

module.exports = {
    cmd: ["delallnotes", "deleteallnotes", "removeallnotes", "clearnotes", "delnotes"],
    help: ["delallnotes"],
    tags: ["tools"],
    exec: async (m, Moody) => {
        try {
            const count = clearNotes(m.sender);
            if (count === 0) return m.reply("📭 No tienes notas para eliminar.");
            return m.reply(`🗑️ Se eliminaron *${count}* nota${count === 1 ? "" : "s"}.`);
        } catch (error) {
            console.error("[DELALLNOTES]", error);
            return m.reply(`❌ No se pudieron eliminar las notas: ${error.message}`);
        }
    }
};