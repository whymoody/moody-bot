const fs = require("fs");
const path = require("path");

const STORE_PATH = path.join(__dirname, "../db/jail.json");
const KARMA_MIN = -1000;
const KARMA_MAX = 1000;
const LIGHT_KARMA = 100;
const DARK_KARMA = -100;

function normalizeUser(jid) {
    return String(jid || "").split(":")[0];
}

function clampKarma(value) {
    return Math.max(KARMA_MIN, Math.min(KARMA_MAX, Math.trunc(value)));
}

function readStore() {
    try {
        const data = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
        if (!data || typeof data !== "object" || Array.isArray(data)) {
            throw new Error("Formato inválido en el registro de la cárcel.");
        }
        return data;
    } catch (error) {
        if (error.code === "ENOENT") return {};
        throw error;
    }
}

function writeStore(store) {
    const temporaryPath = `${STORE_PATH}.${process.pid}.tmp`;
    try {
        fs.writeFileSync(temporaryPath, `${JSON.stringify(store, null, 2)}\n`, "utf8");
        fs.renameSync(temporaryPath, STORE_PATH);
    } catch (error) {
        if (fs.existsSync(temporaryPath)) fs.unlinkSync(temporaryPath);
        throw error;
    }
}

function getRecord(jid) {
    const user = normalizeUser(jid);
    const record = readStore()[user] || {};
    return {
        karma: clampKarma(Number(record.karma) || 0),
        jailedUntil: Number(record.jailedUntil) || 0,
        arrestAt: Number(record.arrestAt) || 0,
    };
}

function saveRecord(jid, patch) {
    const user = normalizeUser(jid);
    if (!user) throw new Error("JID inválido.");

    const store = readStore();
    const current = store[user] || {};
    const next = { ...current, ...patch };
    if (patch.karma !== undefined) next.karma = clampKarma(Number(patch.karma) || 0);

    store[user] = next;
    writeStore(store);
    return next;
}

function getKarma(jid) {
    return getRecord(jid).karma;
}

function addKarma(jid, delta) {
    const karma = getKarma(jid) + (Number(delta) || 0);
    return saveRecord(jid, { karma }).karma;
}

function alignmentFor(karma) {
    const value = Number(karma) || 0;
    if (value >= LIGHT_KARMA) return "Luz";
    if (value <= DARK_KARMA) return "Oscuro";
    return "Neutral";
}

function jail(jid, durationMs) {
    const jailedUntil = Date.now() + Math.max(0, Number(durationMs) || 0);
    saveRecord(jid, { jailedUntil });
    return jailedUntil;
}

function release(jid) {
    saveRecord(jid, { jailedUntil: 0 });
}

function remainingJailMs(jid, now = Date.now()) {
    const jailedUntil = getRecord(jid).jailedUntil;
    return jailedUntil > now ? jailedUntil - now : 0;
}

function isJailed(jid) {
    return remainingJailMs(jid) > 0;
}

function remainingArrestCooldownMs(jid, cooldownMs, now = Date.now()) {
    const arrestAt = getRecord(jid).arrestAt;
    if (!arrestAt) return 0;
    return Math.max(0, arrestAt + cooldownMs - now);
}

function markArrestUsed(jid) {
    saveRecord(jid, { arrestAt: Date.now() });
}

function formatDuration(ms) {
    const totalSeconds = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const parts = [];
    if (hours > 0) parts.push(`${hours} h`);
    if (minutes > 0) parts.push(`${minutes} min`);
    if (hours === 0 && seconds > 0) parts.push(`${seconds} s`);

    return parts.join(" ") || "0 s";
}

module.exports = {
    alignmentFor,
    addKarma,
    formatDuration,
    getRecord,
    getKarma,
    isJailed,
    jail,
    markArrestUsed,
    release,
    remainingArrestCooldownMs,
    remainingJailMs,
};
