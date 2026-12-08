module.exports = {
    cmd: ["moon", "moonphase", "lunar", "lunarphase", "luna"],
    help: ["luna"],
    tags: ["tools"],
    exec: async (m, Moody) => {
        // ── small caps helper ─────────────────────────
        const smallCapsMap = {
            'a': 'ᴀ', 'b': 'ʙ', 'c': 'ᴄ', 'd': 'ᴅ', 'e': 'ᴇ', 'f': 'ғ', 'g': 'ɢ', 'h': 'ʜ', 'i': 'ɪ', 'j': 'ᴊ',
            'k': 'ᴋ', 'l': 'ʟ', 'm': 'ᴍ', 'n': 'ɴ', 'o': 'ᴏ', 'p': 'ᴘ', 'q': 'q', 'r': 'ʀ', 's': 'ꜱ', 't': 'ᴛ',
            'u': 'ᴜ', 'v': 'ᴠ', 'w': 'ᴡ', 'x': 'x', 'y': 'ʏ', 'z': 'ᴢ',
            'á': 'á', 'é': 'é', 'í': 'í', 'ó': 'ó', 'ú': 'ú', 'ñ': 'ñ'
        };
        const sc = (text) =>
            text.split('').map(c => smallCapsMap[c.toLowerCase()] ?? c).join('');

        // ── cálculo lunar ─────────────────────────────
        const now = new Date();
        const synodicMonth = 29.530588853;
        const julianDay = Date.now() / 86400000 + 2440587.5;
        const phase = ((julianDay - 2451550.1) % synodicMonth + synodicMonth) % synodicMonth;
        const phaseFraction = phase / synodicMonth;

        let emoji, name, desc, face;
        if (phaseFraction < 0.03 || phaseFraction >= 0.97) {
            emoji = "🌑"; name = "Luna Nueva";        desc = "La luna no es visible";           face = "՞߹ - ߹՞";
        } else if (phaseFraction < 0.22) {
            emoji = "🌒"; name = "Luna Creciente";    desc = "Creciendo hacia el primer cuarto"; face = "˃̵ᴗ˂̵";
        } else if (phaseFraction < 0.28) {
            emoji = "🌓"; name = "Primer Cuarto";     desc = "Media luna, creciendo";            face = "₍ᐢ•ﻌ•ᐢ₎";
        } else if (phaseFraction < 0.47) {
            emoji = "🌔"; name = "Gibosa Creciente";  desc = "Creciendo hacia la luna llena";    face = "˶ˊᜊˋ˶";
        } else if (phaseFraction < 0.53) {
            emoji = "🌕"; name = "Luna Llena";        desc = "Totalmente iluminada";             face = "≧ ω ≦";
        } else if (phaseFraction < 0.72) {
            emoji = "🌖"; name = "Gibosa Menguante";  desc = "Menguando desde la luna llena";    face = "ꈍ◡ꈍ";
        } else if (phaseFraction < 0.78) {
            emoji = "🌗"; name = "Último Cuarto";     desc = "Media luna, menguando";            face = "¯▿¯";
        } else {
            emoji = "🌘"; name = "Luna Menguante";    desc = "Casi luna nueva";                  face = "•́︿•̀";
        }

        const illumination = Math.round(50 * (1 - Math.cos(phaseFraction * 2 * Math.PI)));
        const ageDays = phase.toFixed(1);
        const stars = "✦".repeat(Math.max(1, Math.round(illumination / 12)));

        const toFull = phaseFraction < 0.5
            ? ((0.5 - phaseFraction) * synodicMonth).toFixed(1)
            : ((1.5 - phaseFraction) * synodicMonth).toFixed(1);
        const toNew = ((1.0 - phaseFraction) * synodicMonth).toFixed(1);

        const formattedDate = now.toLocaleDateString("es-MX", {
            weekday: "long", day: "numeric", month: "long", year: "numeric"
        });

        // ── mensaje ──────────────────────────────────
        const text = `☁️˖⸝⸝₊˚　　𐙚　　⋆｡°✩

        ☾ 𐙚 *${sc("MOON PHASE")}* 𐙚 ☽

              ${emoji}
         *${name.toUpperCase()}*

        ${face}
        _${desc}_

   𓂃.🪻݁˖ ˚༘ ⋆｡° 🩵₊ ⊹ 𓂃

      𝜗𝜚 *${sc("ILUMINACIÓN")}*
           *${illumination}%*
           ${stars}

      ୭ৎ *${sc("EDAD DEL CICLO")}*
           ${ageDays} / ${synodicMonth.toFixed(1)} días

      𝝑୧ *${sc("PRÓXIMA LLENA")}*
           en ${toFull} días

      ꪆৎ *${sc("PRÓXIMA NUEVA")}*
           en ${toNew} días

   𓂃˚‧𓆸 ──────────────

      📅 _${formattedDate}_

    >  >⋆｡°✩ ✦ ムーディー・ボット ✦ ✩°｡⋆
        ₊˚⊹♡ 𐙚 ˶ᵔ ᵕ ᵔ˶ 𐙚 ♡⊹˚₊`;

        await m.reply(text);
    }
};