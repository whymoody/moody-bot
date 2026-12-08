module.exports = {
    cmd: ["palindrome", "ispalindrome", "checkpalindrome"],
    help: ["palindrome"],
    tags: ["tools"],
    exec: async (m, Moody, { args = [] } = {}) => {
        const q = args.join(" ");
        if (!q) return m.reply("❌ Uso: .palindrome <texto>");

        const clean = q
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "");
        const reversed = clean.split("").reverse().join("");
        const is = clean === reversed;

        await m.reply(`🔁 *"${q}"*\n${is ? "✅ ¡Sí es un palíndromo!" : "❌ No es un palíndromo."}\nInvertido: *${reversed}*`);
    }
};