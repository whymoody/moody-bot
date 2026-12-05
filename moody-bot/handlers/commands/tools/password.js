const { randomInt } = require("crypto");

module.exports = {
    cmd: ["password", "contraseña"],
    help: ["password"],
    tags: ["tools"],
    exec: async (m, Moody, { args = [] } = {}) => {
        const length = Math.min(64, Math.max(8, parseInt(args[0]) || 16));
        const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+-=[]{}|;:,.<>?";
        let pass = "";
        for (let i = 0; i < length; i++) {
            pass += chars[randomInt(chars.length)];
        }
        await m.reply(`🔐 *Contraseña generada (${length} caracteres):*\n\`\`\`${pass}\`\`\``);
    }
};