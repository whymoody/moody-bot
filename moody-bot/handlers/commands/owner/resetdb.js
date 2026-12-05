const path = require("path");
const sqlite3 = require("sqlite3");
const { isOwner } = require("../../../utils/isOwner");
const { saveNotes, saveSettings } = require("../../../utils/settingsManager");

const DATABASE_PATH = path.resolve(__dirname, "../../../db/database.db");
const RESETTABLE_TABLES = [
    "users",
    "groups",
    "afk",
    "stats",
    "config",
    "settings",
    "moderators",
    "moderator_aliases",
];

function openDatabase() {
    return new Promise((resolve, reject) => {
        const database = new sqlite3.Database(DATABASE_PATH, error => {
            if (error) return reject(error);
            database.configure("busyTimeout", 5000);
            resolve(database);
        });
    });
}

function all(database, sql, params = []) {
    return new Promise((resolve, reject) => {
        database.all(sql, params, (error, rows) => {
            if (error) return reject(error);
            resolve(rows || []);
        });
    });
}

function run(database, sql) {
    return new Promise((resolve, reject) => {
        database.run(sql, function (error) {
            if (error) return reject(error);
            resolve(this.changes || 0);
        });
    });
}

function closeDatabase(database) {
    return new Promise((resolve, reject) => {
        database.close(error => error ? reject(error) : resolve());
    });
}

async function clearDatabase() {
    const database = await openDatabase();
    try {
        const tables = await all(
            database,
            "SELECT name FROM sqlite_master WHERE type = 'table'",
        );
        const existingTables = new Set(tables.map(table => table.name));
        const tablesToClear = RESETTABLE_TABLES.filter(table => existingTables.has(table));
        const deletedRows = {};

        await run(database, "BEGIN IMMEDIATE");
        try {
            for (const table of tablesToClear) {
                deletedRows[table] = await run(database, `DELETE FROM "${table}"`);
            }
            await run(database, "COMMIT");
        } catch (error) {
            try {
                await run(database, "ROLLBACK");
            } catch (rollbackError) {
                console.error("[RESETDB] No se pudo revertir la transacción:", rollbackError);
            }
            throw error;
        }

        return deletedRows;
    } finally {
        await closeDatabase(database);
    }
}

module.exports = {
    cmd: ["resetdb"],
    help: ["resetdb"],
    args: ["confirm"],
    desc: "Borra los datos de la base del bot (solo owner)",
    tags: ["owner"],
    owner: true,
    exec: async (m, Moody, { args = [], prefix = ".", cmd = "resetdb" } = {}) => {
        if (!(await isOwner(m, Moody))) {
            return m.reply("❌ Exclusivo del owner.");
        }

        if (args.length !== 1 || args[0]?.toLowerCase() !== "confirm") {
            return m.reply(
                `⚠️ *PELIGRO*\nSe borrarán usuarios, configuraciones, notas, estadísticas, grupos y moderadores. ` +
                `No se modificará la configuración del bot ni la sesión de WhatsApp.\n\n` +
                `Para confirmar, escribe: *${prefix + cmd} confirm*`,
            );
        }

        try {
            const deletedRows = await clearDatabase();
            saveSettings({});
            saveNotes([]);
            const totalRows = Object.values(deletedRows).reduce((total, count) => total + count, 0);

            return m.reply(
                `Base de datos reseteada. Se eliminaron ${totalRows} registros. ` +
                "La configuración del bot y la sesión de WhatsApp se conservaron.",
            );
        } catch (error) {
            console.error("[RESETDB] No se pudo completar el reseteo:", error);
            return m.reply(`No se pudo completar el reseteo: ${error.message}`);
        }
    },
};
