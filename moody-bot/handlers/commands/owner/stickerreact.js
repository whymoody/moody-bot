const crypto = require("crypto");
const path = require("path");
const sqlite3 = require("sqlite3");
const { prepareWAMessageMedia } = require("@whiskeysockets/baileys");
const { isOwner } = require("../../../utils/isOwner");

const DATABASE_PATH = path.resolve(__dirname, "../../../db/database.db");
let databasePromise;

function openDatabase() {
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const database = new sqlite3.Database(DATABASE_PATH, (error) => {
        if (error) return reject(error);

        database.serialize(() => {
          database.run(
            `CREATE TABLE IF NOT EXISTS sticker_react_items (
              name TEXT PRIMARY KEY,
              base64 TEXT NOT NULL,
              created_at INTEGER NOT NULL,
              is_emoji INTEGER NOT NULL
            )`,
            (createItemsError) => {
              if (createItemsError) {
                return database.close(() => reject(createItemsError));
              }
              database.run(
                `CREATE TABLE IF NOT EXISTS sticker_react_settings (
                  name TEXT PRIMARY KEY,
                  value INTEGER NOT NULL
                )`,
                (createSettingsError) => {
                  if (createSettingsError) {
                    return database.close(() => reject(createSettingsError));
                  }
                  resolve(database);
                },
              );
            },
          );
        });
      });
    }).catch((error) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

function run(database, sql, params = []) {
  return new Promise((resolve, reject) => {
    database.run(sql, params, function (error) {
      if (error) return reject(error);
      resolve(this.changes);
    });
  });
}

function get(database, sql, params = []) {
  return new Promise((resolve, reject) => {
    database.get(sql, params, (error, row) => {
      if (error) return reject(error);
      resolve(row);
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

async function getAutoReact(database) {
  const setting = await get(
    database,
    "SELECT value FROM sticker_react_settings WHERE name = ?",
    ["autoReact"],
  );
  return setting?.value === 1;
}

async function setAutoReact(database, enabled) {
  await run(
    database,
    "INSERT OR REPLACE INTO sticker_react_settings (name, value) VALUES (?, ?)",
    ["autoReact", enabled ? 1 : 0],
  );
}

async function getSticker(database, name) {
  return get(database, "SELECT * FROM sticker_react_items WHERE name = ?", [
    name,
  ]);
}

async function sendSticker(sock, chatJid, targetKey, stickerData) {
  if (!chatJid || !targetKey?.id) {
    throw new Error("No se pudo determinar el mensaje al que reaccionar.");
  }

  if (!stickerData) return;

  const buffer = Buffer.from(stickerData.base64, "base64");
  const media = await prepareWAMessageMedia(
    { sticker: buffer },
    { upload: sock.waUploadToServer },
  );
  const stickerMessage = media?.stickerMessage;
  if (!stickerMessage) throw new Error("Error preparando el sticker.");

  stickerMessage.premium = 1;
  stickerMessage.isAiSticker = false;

  const parentMessageKey = {
    remoteJid: chatJid,
    id: targetKey.id,
    participant: targetKey.participant || chatJid,
    fromMe: targetKey.fromMe ?? false,
  };

  const payload = {
    messageContextInfo: {
      messageAssociation: { associationType: 11, parentMessageKey },
    },
    stickerMessage,
  };
  const messageId = `3EB0${crypto.randomBytes(8).toString("hex").toUpperCase()}`;
  await sock.relayMessage(chatJid, payload, { messageId });
}

async function handleReaction(sock, message) {
  const reaction = message.message?.reactionMessage;
  const emoji = reaction?.text?.trim();
  const targetKey = reaction?.key;
  if (!emoji || !targetKey?.id) return;

  try {
    const database = await openDatabase();
    if (!(await getAutoReact(database))) return;
    const sticker = await getSticker(database, emoji);
    if (!sticker) return;

    await sendSticker(sock, targetKey.remoteJid || message.key?.remoteJid, {
      ...targetKey,
    }, sticker);
  } catch (error) {
    console.error("[StickerReact Error]:", error);
  }
}

async function react(m, sock, emoji) {
  if (typeof m.react === "function") return m.react(emoji);
  return sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } });
}

module.exports = {
  cmd: ["sreact", "sreaccion"],
  help: ["sreact"],
  args: ["save <nombre/emoji> | on | off | list | del <nombre> | <nombre>"],
  desc: "Stickers como reacción global (solo owner configura).",
  tags: ["owner"],
  handleReaction,
  exec: async (m, sock, { args = [] } = {}) => {
    let database;
    try {
      database = await openDatabase();
    } catch (error) {
      console.error("[StickerReact] No se pudo abrir la base de datos:", error);
      return m.reply("Base de datos no disponible.");
    }

    const subCmd = args[0]?.toLowerCase();
    const stickerName = args.slice(1).join(" ").trim();
    const ownerCommands = [
      "save",
      "add",
      "on",
      "off",
      "list",
      "lista",
      "del",
      "delete",
      "remove",
    ];

    if (ownerCommands.includes(subCmd) && !(await isOwner(m, sock))) {
      return m.reply("Solo el *owner* puede configurar los stickers.");
    }

    try {
      if (subCmd === "on" || subCmd === "off") {
        const enabled = subCmd === "on";
        await setAutoReact(database, enabled);
        return m.reply(
          `Modo auto-reacción *GLOBAL* ${enabled ? "ACTIVADO" : "DESACTIVADO"}.`,
        );
      }

      if (subCmd === "save" || subCmd === "add") {
        if (!m.quoted || m.quoted.mtype !== "stickerMessage") {
          return m.reply("Cita un sticker para guardarlo.");
        }
        if (!stickerName) {
          return m.reply("Escribe un nombre o un emoji para el sticker.");
        }
        if (await getSticker(database, stickerName)) {
          return m.reply(`Ya existe un sticker global con *${stickerName}*.`);
        }

        await react(m, sock, "wait");
        try {
          const buffer = await sock.downloadMediaMessage(m.quoted);
          if (!buffer?.length) throw new Error("No se pudo descargar el sticker.");

          await run(
            database,
            `INSERT INTO sticker_react_items (name, base64, created_at, is_emoji)
             VALUES (?, ?, ?, ?)`,
            [
              stickerName,
              buffer.toString("base64"),
              Date.now(),
              /\p{Extended_Pictographic}/u.test(stickerName) ? 1 : 0,
            ],
          );
          await react(m, sock, "done");
          return m.reply(`Sticker global guardado para *${stickerName}*.`);
        } catch (error) {
          await react(m, sock, "error");
          return m.reply(`Error al guardar el sticker: ${error.message}`);
        }
      }

      if (subCmd === "list" || subCmd === "lista") {
        const stickers = await all(
          database,
          "SELECT name FROM sticker_react_items ORDER BY name",
        );
        if (!stickers.length) {
          return m.reply("No hay stickers globales guardados.");
        }

        const state = (await getAutoReact(database))
          ? "ACTIVADO"
          : "DESACTIVADO";
        const list = stickers.map((sticker) => `- ${sticker.name}`).join("\n");
        return m.reply(
          `Stickers globales:\n\n${list}\n\nAuto-reacción: *${state}*`,
        );
      }

      if (["del", "delete", "remove"].includes(subCmd)) {
        if (!stickerName) {
          return m.reply("Escribe el nombre/emoji del sticker a borrar.");
        }
        const deleted = await run(
          database,
          "DELETE FROM sticker_react_items WHERE name = ?",
          [stickerName],
        );
        if (!deleted) {
          return m.reply(`No existe el sticker *${stickerName}*.`);
        }
        return m.reply(`Sticker *${stickerName}* eliminado.`);
      }

      const sticker = subCmd && (await getSticker(database, subCmd));
      if (!subCmd) {
        return m.reply("Usa: .sreact <nombre/emoji> (citando el mensaje).");
      }
      if (!sticker) {
        return m.reply(`No existe el sticker *${subCmd}*.`);
      }
      if (!m.quoted) {
        return m.reply("Cita el mensaje al que quieres reaccionar.");
      }

      await react(m, sock, "wait");
      try {
        await sendSticker(
          sock,
          m.chat?.id || m.chat || m.quoted.key?.remoteJid,
          {
            id: m.quoted.id || m.quoted.key?.id,
            participant:
              m.quoted.sender?.id ||
              m.quoted.sender ||
              m.quoted.key?.participant,
            fromMe: m.quoted.key?.fromMe ?? false,
          },
          sticker,
        );
        await react(m, sock, "done");
      } catch (error) {
        await react(m, sock, "error");
        await m.reply(`Error: ${error?.message || error}`);
      }
    } catch (error) {
      console.error("[StickerReact] Error al ejecutar el comando:", error);
      return m.reply(`Error al ejecutar stickerreact: ${error.message}`);
    }
  },
};
