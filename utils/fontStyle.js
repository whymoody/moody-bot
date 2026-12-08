const FONTS = {
    normal: text => text,
    mono: text => `\`\`\`${text}\`\`\``,
    bold: text => `*${text}*`,
    italic: text => `_${text}_`,
    strike: text => `~${text}~`,
};

const NESTED_MESSAGE_TYPES = [
    "extendedTextMessage",
    "imageMessage",
    "videoMessage",
    "documentMessage",
];
const WRAPPED_MESSAGE_TYPES = [
    "ephemeralMessage",
    "viewOnceMessage",
    "viewOnceMessageV2",
    "viewOnceMessageV2Extension",
    "documentWithCaptionMessage",
    "editedMessage",
];

function applyFontStyle(content, style) {
    if (typeof style !== "string" || !Object.prototype.hasOwnProperty.call(FONTS, style)) {
        return content;
    }

    const format = FONTS[style];
    if (style === "normal" || !format) return content;
    if (typeof content === "string") return format(content);
    if (!content || typeof content !== "object" || Array.isArray(content)) return content;

    let formattedContent = content;
    const set = (key, value) => {
        if (formattedContent === content) formattedContent = { ...content };
        formattedContent[key] = value;
    };

    for (const key of ["text", "caption", "conversation"]) {
        if (typeof content[key] === "string" && content[key]) {
            set(key, format(content[key]));
        }
    }

    for (const key of NESTED_MESSAGE_TYPES) {
        const nested = content[key];
        if (!nested || typeof nested !== "object") continue;
        const formattedNested = applyFontStyle(nested, style);
        if (formattedNested !== nested) set(key, formattedNested);
    }

    for (const key of WRAPPED_MESSAGE_TYPES) {
        const wrapper = content[key];
        if (!wrapper?.message || typeof wrapper.message !== "object") continue;
        const formattedMessage = applyFontStyle(wrapper.message, style);
        if (formattedMessage !== wrapper.message) {
            set(key, { ...wrapper, message: formattedMessage });
        }
    }

    return formattedContent;
}

module.exports = { FONTS, applyFontStyle };
