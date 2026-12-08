const { loadNotes, saveNotes } = require("./settingsManager");

const MAX_NOTE_LENGTH = 4000;

function normalizeUser(userId) {
    return String(userId || "").split(":")[0];
}

function belongsTo(note, user) {
    return normalizeUser(note.user) === user;
}

function nextId(notes) {
    return notes.reduce((max, note) => Math.max(max, Number(note.id) || 0), 0) + 1;
}

function validateContent(text) {
    const content = String(text || "").trim();
    if (!content) throw new Error("La nota está vacía.");
    if (content.length > MAX_NOTE_LENGTH) {
        throw new Error(`La nota no puede superar ${MAX_NOTE_LENGTH} caracteres.`);
    }
    return content;
}

function listNotes(userId) {
    const user = normalizeUser(userId);
    return loadNotes()
        .filter(note => belongsTo(note, user))
        .sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
}

function findNote(userId, id) {
    const user = normalizeUser(userId);
    return loadNotes().find(note => Number(note.id) === id && belongsTo(note, user)) || null;
}

function addNote(userId, text) {
    const content = validateContent(text);
    const notes = loadNotes();
    const note = {
        id: nextId(notes),
        user: normalizeUser(userId),
        text: content,
        createdAt: new Date().toISOString(),
    };
    notes.push(note);
    saveNotes(notes);
    return note;
}

function updateNote(userId, id, text) {
    const content = validateContent(text);
    const user = normalizeUser(userId);
    const notes = loadNotes();
    const index = notes.findIndex(note => Number(note.id) === id && belongsTo(note, user));
    if (index === -1) return null;

    notes[index] = { ...notes[index], text: content, updatedAt: new Date().toISOString() };
    saveNotes(notes);
    return notes[index];
}

function removeNote(userId, id) {
    const user = normalizeUser(userId);
    const notes = loadNotes();
    const remaining = notes.filter(note => !(Number(note.id) === id && belongsTo(note, user)));
    if (remaining.length === notes.length) return false;

    saveNotes(remaining);
    return true;
}

function clearNotes(userId) {
    const user = normalizeUser(userId);
    const notes = loadNotes();
    const remaining = notes.filter(note => !belongsTo(note, user));
    const removed = notes.length - remaining.length;
    if (removed > 0) saveNotes(remaining);
    return removed;
}

module.exports = {
    MAX_NOTE_LENGTH,
    listNotes,
    findNote,
    addNote,
    updateNote,
    removeNote,
    clearNotes,
};
