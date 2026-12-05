const sharp = require("sharp");

function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;
    if (max === min) { h = s = 0; }
    else {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
            case g: h = ((b - r) / d + 2) / 6; break;
            case b: h = ((r - g) / d + 4) / 6; break;
        }
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

module.exports = {
    cmd: ["color", "colorinfo", "hex", "rgb", "colorpicker"],
    help: ["color"],
    tags: ["tools"],
    exec: async (m, Moody, { args = [] } = {}) => {
        const q = args.join(" ").trim();
        if (!q) return m.reply("❌ Uso: .color #FF5733 o .color 255,87,51");

        let r, g, b, hex;
        if (q.startsWith("#")) {
            hex = q.slice(1);
            if (!/^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) {
                return m.reply("❌ HEX inválido. Usa #RGB o #RRGGBB.");
            }
            if (hex.length === 3) hex = hex.split("").map(c => c + c).join("");
            r = parseInt(hex.substring(0, 2), 16);
            g = parseInt(hex.substring(2, 4), 16);
            b = parseInt(hex.substring(4, 6), 16);
            hex = hex.toUpperCase();
        } else if (q.includes(",")) {
            const rgb = q.match(/^\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*$/);
            if (!rgb) return m.reply("❌ RGB inválido. Usa tres valores entre 0 y 255.");
            [, r, g, b] = rgb.map(Number);
            if ([r, g, b].some(value => value < 0 || value > 255)) {
                return m.reply("❌ Cada valor RGB debe estar entre 0 y 255.");
            }
            hex = [r, g, b].map(value => value.toString(16).padStart(2, "0")).join("").toUpperCase();
        } else {
            return m.reply("❌ Usa hex (#FF5733) o RGB (255,87,51)");
        }

        const hsl = rgbToHsl(r, g, b);
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#${hex}"/></svg>`;

        try {
            const image = await sharp(Buffer.from(svg)).png().toBuffer();
            await Moody.sendMessage(m.chat, {
                image,
                caption: `🎨 *Información del Color*\n\n🔵 HEX: *#${hex}*\n🔴 RGB: *${r}, ${g}, ${b}*\n🟡 HSL: *${hsl.h}°, ${hsl.s}%, ${hsl.l}%*`,
            }, { quoted: m });
        } catch (error) {
            console.error("[COLOR] No se pudo generar la imagen:", error);
            await m.reply(`🎨 *Información del Color*\n\n🔵 HEX: *#${hex}*\n🔴 RGB: *${r}, ${g}, ${b}*\n🟡 HSL: *${hsl.h}°, ${hsl.s}%, ${hsl.l}%*`);
        }
    }
};