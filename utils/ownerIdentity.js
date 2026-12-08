function toDigits(value) {
    return String(value || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "");
}

function canonicalPhone(value) {
    const raw = String(value || "");
    if (raw.endsWith("@lid")) return "";

    const digits = toDigits(raw);
    if (!digits) return "";
    if (/^521\d{10}$/.test(digits)) return `52${digits.slice(3)}`;
    return digits;
}

function isSamePhone(first, second) {
    const left = canonicalPhone(first);
    const right = canonicalPhone(second);
    return Boolean(left) && left === right;
}

function isOwnerMatch(candidates, owners) {
    const list = (Array.isArray(candidates) ? candidates : [candidates]).filter(Boolean);
    const ownerList = (Array.isArray(owners) ? owners : [owners]).filter(Boolean);
    return list.some((candidate) => ownerList.some((owner) => isSamePhone(owner, candidate)));
}

function collectCandidates(m) {
    return [
        m?.sender,
        m?.participant,
        m?.senderPn,
        m?.participantPn,
        m?.key?.participant,
        m?.key?.senderPn,
        m?.key?.participantPn,
        m?.key?.participantAlt,
        m?.key?.remoteJidAlt,
    ].filter(Boolean);
}

async function resolveCandidates(m, sock) {
    const candidates = [...new Set(collectCandidates(m))];
    const lidMapping = sock?.signalRepository?.lidMapping;
    if (typeof lidMapping?.getPNForLID !== "function") return candidates;

    const lids = candidates.filter((candidate) => String(candidate).endsWith("@lid"));
    for (const lid of lids) {
        try {
            const phoneJid = await lidMapping.getPNForLID(lid);
            if (phoneJid) candidates.push(phoneJid);
        } catch (error) {
            console.warn("[OWNER CHECK] No se pudo resolver el LID:", error.message);
        }
    }

    return candidates;
}

module.exports = {
    canonicalPhone,
    collectCandidates,
    isOwnerMatch,
    isSamePhone,
    resolveCandidates,
    toDigits,
};
