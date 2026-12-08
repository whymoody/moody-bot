module.exports = {
    cmd: ["notes", "notas"],
    help: ["notes"],
    tags: ["tools"],
    exec: async (m, Moody, { prefix = "." } = {}) => {
        return m.reply(
            `📝 *Comandos de notas*\n\n` +
            `*${prefix}addnote <texto>*\n> Guarda una nota nueva (también vale responder a un mensaje)\n\n` +
            `*${prefix}getnotes*\n> Lista tus notas con su ID\n\n` +
            `*${prefix}getnote <ID>*\n> Muestra el contenido de una nota\n\n` +
            `*${prefix}updatenote <ID> <texto>*\n> Reemplaza el contenido de una nota\n\n` +
            `*${prefix}delnote <ID>*\n> Borra una nota concreta\n\n` +
            `*${prefix}delallnotes*\n> Borra todas tus notas`,
        );
    }
};