const fs = require("fs");
const path = require("path");

const SETTINGS_PATH = path.join(__dirname, "../db/bot-settings.json");
const NOTES_PATH = path.join(__dirname, "../db/notes.json");

function readJson(filePath, fallback, isValid) {
    try {
        const value = JSON.parse(fs.readFileSync(filePath, "utf8"));
        if (!isValid(value)) {
            throw new Error(`Formato inválido en ${filePath}`);
        }
        return value;
    } catch (error) {
        if (error.code === "ENOENT") return fallback;
        throw error;
    }
}

function writeJson(filePath, value) {
    const temporaryPath = `${filePath}.${process.pid}.tmp`;
    try {
        fs.writeFileSync(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
        fs.renameSync(temporaryPath, filePath);
    } catch (error) {
        if (fs.existsSync(temporaryPath)) fs.unlinkSync(temporaryPath);
        throw error;
    }
}

function loadSettings() {
    return readJson(SETTINGS_PATH, {}, value =>
        value !== null && typeof value === "object" && !Array.isArray(value),
    );
}

function saveSettings(settings) {
    if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
        throw new TypeError("La configuración debe ser un objeto.");
    }
    writeJson(SETTINGS_PATH, settings);
}

function loadNotes() {
    return readJson(NOTES_PATH, [], Array.isArray);
}

function saveNotes(notes) {
    if (!Array.isArray(notes)) {
        throw new TypeError("Las notas deben ser una lista.");
    }
    writeJson(NOTES_PATH, notes);
}

module.exports = { loadSettings, saveSettings, loadNotes, saveNotes };
