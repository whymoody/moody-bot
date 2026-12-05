const fs = require("fs");
const path = require("path");

const { Users } = require("../db");
const { SESSION_NAME = "auth/main" } = require("./config.json");

const AUTH_DIR = path.join(__dirname, "..", SESSION_NAME);

function normalizeJid(jid = "") {
    return String(jid).trim().replace(/:\d+@/, "@");
}

function digitsOnly(jid = "") {
    return String(jid).split("@")[0].split(":")[0].replace(/\D/g, "");
}

function mappedJidFromDisk(jid) {
    const digits = digitsOnly(jid);
    if (!digits) return null;

    const isLid = String(jid).endsWith("@lid");
    const fileName = isLid
        ? `lid-mapping-${digits}_reverse.json`
        : `lid-mapping-${digits}.json`;

    try {
        const value = JSON.parse(fs.readFileSync(path.join(AUTH_DIR, fileName), "utf8"));
        if (typeof value !== "string" || !value.trim()) return null;
        return isLid ? `${value.trim()}@s.whatsapp.net` : `${value.trim()}@lid`;
    } catch {
        return null;
    }
}

async function mappedJidFromSocket(jid, sock) {
    const mapping = sock?.signalRepository?.lidMapping;

    try {
        if (String(jid).endsWith("@lid") && typeof mapping?.getPNForLID === "function") {
            const phoneJid = await mapping.getPNForLID(jid);
            if (phoneJid) return normalizeJid(phoneJid);
        } else if (!String(jid).endsWith("@lid") && typeof mapping?.getLIDForPN === "function") {
            const lid = await mapping.getLIDForPN(jid);
            if (lid) return normalizeJid(lid);
        }
    } catch (error) {
        console.warn("[USER LOOKUP] No se pudo convertir el JID en el socket:", error.message);
    }

    return null;
}

async function findRegisteredUser(jid, sock) {
    const targetJid = normalizeJid(jid);
    if (!targetJid) return null;

    const candidates = [targetJid];
    for (const alternative of [
        await mappedJidFromSocket(targetJid, sock),
        mappedJidFromDisk(targetJid),
    ]) {
        if (alternative && !candidates.includes(alternative)) candidates.push(alternative);
    }

    for (const candidate of candidates) {
        const user = await Users.get(candidate);
        if (!user?.id) continue;

        if (process.env.DEBUG_USER_LOOKUP === "1") {
            console.log("[USER LOOKUP]", { solicitado: targetJid, usado: user.id, balance: user.balance });
        }

        return { jid: user.id, user };
    }

    return null;
}

module.exports = { findRegisteredUser, mappedJidFromDisk, normalizeJid };
