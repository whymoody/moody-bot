const axios = require("axios");

module.exports = {
    cmd: ["shorten", "shorturl", "urlshorten", "tinyurl"],
    help: ["shorten"],
    tags: ["tools"],
    exec: async (m, Moody, { args = [] } = {}) => {
        const q = args.join(" ");
        if (!q) return m.reply("❌ Uso: .shorten <url>");
        let url;
        try {
            url = new URL(q);
        } catch {
            return m.reply("❌ Ingresa una URL válida con http:// o https://");
        }
        if (!["http:", "https:"].includes(url.protocol)) {
            return m.reply("❌ La URL debe usar http:// o https://");
        }

        try {
            const res = await axios.get(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(url.href)}`, {
                timeout: 15000,
            });
            const shortened = String(res.data).trim();
            if (!/^https?:\/\/\S+$/i.test(shortened)) {
                throw new Error("El servicio devolvió una respuesta inválida.");
            }
            await m.reply(`🔗 *URL Acortada:*\n${shortened}`);
        } catch (error) {
            console.error("[SHORTEN] No se pudo acortar la URL:", error);
            await m.reply(`❌ No se pudo acortar la URL: ${error.message}`);
        }
    }
};