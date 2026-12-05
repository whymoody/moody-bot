module.exports = {
    cmd: ["age", "calcage", "edad"],
    help: ["edad"],
    tags: ["tools"],
    exec: async (m, Moody, { args = [] } = {}) => {
        const q = args.join(" ");
        if (!q) return m.reply(" Ingresa tu fecha de nacimiento: .age DD/MM/YYYY\nEjemplo: .age 15/03/2000");

        const match = q.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        if (!match) return m.reply("Formato: DD/MM/YYYY");

        const [, dayText, monthText, yearText] = match;
        const day = Number(dayText);
        const month = Number(monthText);
        const year = Number(yearText);
        const birth = new Date(year, month - 1, day);
        const now = new Date();

        if (
            !Number.isFinite(birth.getTime()) ||
            birth.getFullYear() !== year ||
            birth.getMonth() !== month - 1 ||
            birth.getDate() !== day
        ) return m.reply("Fecha inválida.");

        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        if (birth > today) return m.reply("La fecha de nacimiento no puede ser futura.");

        let years = today.getFullYear() - year;
        let months = today.getMonth() - (month - 1);
        let days = today.getDate() - day;

        if (days < 0) {
            months--;
            days += new Date(today.getFullYear(), today.getMonth(), 0).getDate();
        }
        if (months < 0) {
            years--;
            months += 12;
        }

        const nextBday = new Date(today.getFullYear(), month - 1, day);
        if (nextBday < today) nextBday.setFullYear(today.getFullYear() + 1);
        const daysUntil = Math.round(
            (Date.UTC(nextBday.getFullYear(), nextBday.getMonth(), nextBday.getDate()) -
                Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) /
                86400000,
        );

        await m.reply(`*Calculadora de Edad*\n\n Nacimiento: ${day}/${month}/${year}\n Edad: *${years} años, ${months} meses, ${days} días*\n Próximo cumpleaños en: *${daysUntil} días*`);
    }
};