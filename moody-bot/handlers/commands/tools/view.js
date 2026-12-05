const { downloadMediaMessage } = require("@whiskeysockets/baileys");

// Caché global (se pierde al reiniciar el bot)
if (!global.viewOnceCache) global.viewOnceCache = new Map();

module.exports = {
  tags: ["tools"],
  cmd: ["view", "viewonce", "ver", "vv"],
  help: ["view", "vv"],
  exec: async (m, Moody) => {
    try {
      const targetId = m.quoted?.id || m.message?.extendedTextMessage?.contextInfo?.stanzaId;

      if (!targetId) {
        return m.reply("• Responde a un mensaje *Ver una vez*");
      }

      // 1. Buscar en la caché
      if (global.viewOnceCache.has(targetId)) {
        const cached = global.viewOnceCache.get(targetId);

        if (cached.type === "imageMessage") {
          await Moody.sendMessage(m.chat, {
            image: cached.buffer,
            caption: "*View Once recuperado*"
          });
        } else if (cached.type === "videoMessage") {
          await Moody.sendMessage(m.chat, {
            video: cached.buffer,
            caption: "*View Once recuperado*"
          });
        } else if (cached.type === "audioMessage") {
          await Moody.sendMessage(m.chat, {
            audio: cached.buffer,
            mimetype: "audio/mp4",
            ptt: true
          });
        }
        return;
      }

      // 2. Si no está en caché, intenta descargar (suele fallar ahora)
      const quoted = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      if (!quoted) return m.reply("• Responde a un mensaje *Ver una vez*");

      const content = quoted.viewOnceMessageV2?.message 
                   || quoted.viewOnceMessage?.message 
                   || quoted.viewOnceMessageV2Extension?.message 
                   || quoted;

      const type = Object.keys(content)[0];

      if (!["imageMessage", "videoMessage", "audioMessage"].includes(type)) {
        return m.reply("El mensaje no es una foto, video o audio de *Ver una vez*.");
      }

      const messageToDownload = {
        key: {
          remoteJid: m.chat,
          fromMe: m.quoted?.fromMe || false,
          id: targetId,
          participant: m.message.extendedTextMessage.contextInfo.participant
        },
        message: content
      };

      const buffer = await downloadMediaMessage(
        messageToDownload,
        "buffer",
        {},
        { logger: console, reuploadRequest: Moody.updateMediaMessage }
      );

      if (!buffer) throw new Error("Buffer vacío");

      // Guardamos también por si acaso
      global.viewOnceCache.set(targetId, { buffer, type });

      if (type === "imageMessage") {
        await Moody.sendMessage(m.chat, { image: buffer, caption: "*View Once recuperado*" });
      } else if (type === "videoMessage") {
        await Moody.sendMessage(m.chat, { video: buffer, caption: "*View Once recuperado*" });
      } else {
        await Moody.sendMessage(m.chat, { audio: buffer, mimetype: "audio/mp4", ptt: true });
      }

    } catch (e) {
      console.error("[VIEW ERROR]", e);
      m.reply("❌ No se pudo recuperar el mensaje.\nEs posible que WhatsApp ya haya eliminado la media.");
    }
  }
};
