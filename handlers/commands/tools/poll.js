module.exports = {
    cmd: ["poll", "encuesta"],
    help: ["poll"],
    tags: ["tools"],
    exec: async (m, Moody, { args = [] } = {}) => {
        const q = args.join(" ");
        if (!q || !q.includes("|")) return m.reply("❌ Uso: .poll Pregunta | Opción1 | Opción2\nEjemplo: .poll ¿Color favorito? | Rojo | Azul");

        const parts = q.split("|").map(s => s.trim());
        const question = parts[0];
        const options = parts.slice(1);

        if (!question) return m.reply("❌ La pregunta no puede estar vacía.");
        if (options.length < 2) return m.reply("❌ Se necesitan al menos 2 opciones.");
        if (options.length > 12) return m.reply("❌ Máximo 12 opciones.");
        if (options.some(option => !option)) return m.reply("❌ Las opciones no pueden estar vacías.");
        if (new Set(options.map(option => option.toLocaleLowerCase())).size !== options.length) {
            return m.reply("❌ No repitas opciones en la encuesta.");
        }

        await Moody.sendMessage(m.chat, {
            poll: {
                name: question,
                values: options,
                selectableCount: 1,
            },
        }, { quoted: m });
    }
};