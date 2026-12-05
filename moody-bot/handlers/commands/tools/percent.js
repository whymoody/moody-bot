module.exports = {
    cmd: ["percent", "porcentaje"],
    help: ["percent"],
    tags: ["tools"],
    exec: async (m, Moody, { args = [] } = {}) => {
        const q = args.join(" ");
        if (!q) return m.reply("❌ Uso: .percent 20% of 500\no .percent 150 out of 200");

        let result;
        const number = "(-?(?:\\d+(?:\\.\\d+)?|\\.\\d+))";
        const ofMatch = q.match(new RegExp(`^${number}%?\\s+of\\s+${number}$`, "i"));
        const outMatch = q.match(new RegExp(`^${number}\\s+out\\s+of\\s+${number}$`, "i"));

        if (ofMatch) {
            const [, pct, total] = ofMatch;
            const value = Number(pct) / 100 * Number(total);
            if (!Number.isFinite(value)) return m.reply("❌ Los valores producen un resultado inválido.");
            result = `${pct}% de ${total} = *${value.toFixed(2)}*`;
        } else if (outMatch) {
            const [, part, total] = outMatch;
            if (Number(total) === 0) return m.reply("❌ El total no puede ser cero.");
            const value = Number(part) / Number(total) * 100;
            if (!Number.isFinite(value)) return m.reply("❌ Los valores producen un resultado inválido.");
            result = `${part} de ${total} = *${value.toFixed(2)}%*`;
        } else {
            return m.reply("❌ Formato: .percent 20% of 500 o .percent 150 out of 200");
        }

        await m.reply(`📊 ${result}`);
    }
};