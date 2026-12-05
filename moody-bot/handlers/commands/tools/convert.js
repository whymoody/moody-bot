module.exports = {
    cmd: ["convert", "unitconvert", "uc", "convertunit"],
    help: ["convert"],
    tags: ["tools"],
    exec: async (m, Moody, { args = [] } = {}) => {
        if (!args[0] || !args[1] || !args[2]) return m.reply("❌ Uso: .convert <valor> <de> <a>\nEjemplo: .convert 100 km miles");

        const value = Number(args[0]);
        const from_unit = args[1].toLowerCase();
        const to_unit = args[2].toLowerCase();

        if (!Number.isFinite(value)) return m.reply("❌ Valor inválido.");

        const conversions = {
            km: { miles: 0.621371, m: 1000, cm: 100000, ft: 3280.84, inch: 39370.1 },
            miles: { km: 1.60934, m: 1609.34, ft: 5280, cm: 160934 },
            m: { km: 0.001, miles: 0.000621, cm: 100, ft: 3.28084, inch: 39.3701 },
            cm: { m: 0.01, km: 0.00001, inch: 0.393701, ft: 0.0328084 },
            ft: { m: 0.3048, km: 0.0003048, miles: 0.000189394, inch: 12, cm: 30.48 },
            inch: { cm: 2.54, m: 0.0254, ft: 0.0833333 },
            kg: { lbs: 2.20462, g: 1000, oz: 35.274, ton: 0.001 },
            lbs: { kg: 0.453592, g: 453.592, oz: 16 },
            g: { kg: 0.001, lbs: 0.00220462, oz: 0.035274 },
            oz: { g: 28.3495, lbs: 0.0625, kg: 0.0283495 },
            ton: { kg: 1000, lbs: 2204.62 },
            kph: { mph: 0.621371, ms: 0.277778 },
            mph: { kph: 1.60934, ms: 0.44704 },
            ms: { kph: 3.6, mph: 2.23694 },
            gb: { mb: 1024, kb: 1048576, tb: 0.000976563 },
            mb: { gb: 0.000976563, kb: 1024, tb: 9.53674e-7 },
            kb: { mb: 0.000976563, gb: 9.53674e-7 },
            tb: { gb: 1024, mb: 1048576 }
        };

        let result;
        if (from_unit === "c" && to_unit === "f") result = (value * 9/5) + 32;
        else if (from_unit === "f" && to_unit === "c") result = (value - 32) * 5/9;
        else if (from_unit === "c" && to_unit === "k") result = value + 273.15;
        else if (from_unit === "k" && to_unit === "c") result = value - 273.15;
        else if (from_unit === "f" && to_unit === "k") result = (value - 32) * 5/9 + 273.15;
        else if (from_unit === "k" && to_unit === "f") result = (value - 273.15) * 9/5 + 32;
        else if (conversions[from_unit]?.[to_unit] !== undefined) {
            result = value * conversions[from_unit][to_unit];
        } else {
            return m.reply(`❌ No se puede convertir *${from_unit}* a *${to_unit}*.\nSoportados: km, miles, m, cm, ft, inch, kg, lbs, g, oz, ton, kph, mph, gb, mb, kb, tb, c, f, k`);
        }

        if (!Number.isFinite(result)) return m.reply("❌ El resultado de la conversión no es válido.");
        if (["c", "f", "k"].includes(to_unit)) {
            const kelvin = to_unit === "k"
                ? result
                : to_unit === "c"
                    ? result + 273.15
                    : (result - 32) * 5 / 9 + 273.15;
            if (kelvin < 0) return m.reply("❌ La temperatura no puede ser inferior al cero absoluto.");
        }

        await m.reply(`🔄 *${value} ${from_unit}* = *${parseFloat(result.toFixed(6))} ${to_unit}*`);
    }
};