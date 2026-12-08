const { isOwner } = require("./isOwner");
const { mappedJidFromDisk } = require("./userLookup");

function digits(value) {
    return String(value || "").split("@")[0].split(":")[0].replace(/\D/g, "");
}

function senderIdentities(m) {
    const identities = new Set();
    const candidates = [
        m.sender,
        m.senderPn,
        m.key?.participant,
        m.key?.participantAlt,
        m.key?.senderPn,
        m.key?.participantPn,
    ];

    for (const candidate of candidates) {
        if (!candidate) continue;
        identities.add(digits(candidate));
        const mapped = mappedJidFromDisk(candidate);
        if (mapped) identities.add(digits(mapped));
    }

    return [...identities].filter(Boolean);
}

async function isGroupAdmin(m, sock) {
    if (!m.isGroup) return false;

    let metadata;
    try {
        metadata = await sock.groupMetadata(m.chat);
    } catch (error) {
        console.warn("[GROUP ROLE] No se pudo leer el grupo:", error.message);
        return false;
    }

    const identities = senderIdentities(m);
    if (!identities.length) return false;

    return (metadata?.participants || []).some((participant) => {
        const isAdmin = Boolean(participant.admin || participant.isAdmin || participant.isSuperAdmin);
        if (!isAdmin) return false;

        return [participant.id, participant.jid, participant.lid, participant.phoneNumber]
            .filter(Boolean)
            .some((id) => identities.includes(digits(id)));
    });
}

async function canModerate(m, sock) {
    if (!m.isGroup) return isOwner(m, sock);
    if (await isOwner(m, sock)) return true;
    return isGroupAdmin(m, sock);
}

module.exports = { canModerate, isGroupAdmin };
