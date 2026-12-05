function calculate(expression) {
    let position = 0;
    let tokenCount = 0;

    const skipSpaces = () => {
        while (/\s/.test(expression[position] || "")) position++;
    };
    const consume = (character) => {
        skipSpaces();
        if (expression[position] !== character) return false;
        position++;
        tokenCount++;
        return true;
    };
    const parsePrimary = () => {
        skipSpaces();
        if (consume("(")) {
            const value = parseExpression();
            if (!consume(")")) throw new Error("Falta cerrar un paréntesis.");
            return value;
        }

        const match = expression.slice(position).match(/^(?:\d+\.?\d*|\.\d+)/);
        if (!match) throw new Error("Número inválido.");
        position += match[0].length;
        tokenCount++;
        return Number(match[0]);
    };
    const parsePower = () => {
        const base = parsePrimary();
        return consume("^") ? base ** parseUnary() : base;
    };
    const parseUnary = () => {
        if (consume("+")) return parseUnary();
        if (consume("-")) return -parseUnary();
        return parsePower();
    };
    const parseTerm = () => {
        let value = parseUnary();
        while (true) {
            if (consume("*")) value *= parseUnary();
            else if (consume("/")) value /= parseUnary();
            else if (consume("%")) value %= parseUnary();
            else return value;
        }
    };
    const parseExpression = () => {
        let value = parseTerm();
        while (true) {
            if (consume("+")) value += parseTerm();
            else if (consume("-")) value -= parseTerm();
            else return value;
        }
    };

    if (expression.length > 128) throw new Error("La expresión es demasiado larga.");
    const result = parseExpression();
    skipSpaces();
    if (position !== expression.length || tokenCount > 100) {
        throw new Error("Expresión inválida.");
    }
    if (!Number.isFinite(result)) throw new Error("El resultado no es finito.");
    return result;
}

module.exports = {
    cmd: ["calc", "calculadora"],
    help: ["calc"],
    tags: ["tools"],
    exec: async (m, Moody, { args = [] } = {}) => {
        const expr = args.join(" ").trim();
        if (!expr) return m.reply("Uso: .calc <expresión>\nEjemplo: .calc 2+2*10");

        try {
            const result = calculate(expr);
            await m.reply(`*${expr}*\n= *${result}*`);
        } catch (error) {
            await m.reply(`No se pudo calcular: ${error.message}`);
        }
    }
};