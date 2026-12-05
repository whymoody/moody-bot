const QRCode = require("qrcode");

module.exports = {
    cmd: ["qr", "qrcode", "generateqr"],
    help: ["qr"],
    tags: ["tools"],
    exec: async (m, Moody, { args = [] } = {}) => {
        const text = args.join(" ").trim();
        if (!text) return m.reply("❌ Uso: .qr <texto o URL>");
        if (text.length > 1000) return m.reply("❌ El texto es demasiado largo (máximo 1000 caracteres).");

        try {
            const image = await QRCode.toBuffer(text, {
                type: "png",
                width: 512,
                margin: 2,
                errorCorrectionLevel: "M",
            });
            await Moody.sendMessage(m.chat, { image, caption: `📱 *Código QR generado para:* ${text}` }, { quoted: m });
        } catch (error) {
            console.error("[QR] No se pudo generar el código:", error);
            return m.reply(`❌ No se pudo generar el código QR: ${error.message}`);
        }
    }
};