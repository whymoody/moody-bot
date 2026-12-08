const fs = require("fs");
const path = require("path");
const { WAMessageStatus } = require("@whiskeysockets/baileys");
const { BOT_CONFIG } = require("../../../utils/config.json");

const imageDirectory = path.join(__dirname, "../../../media/boobs");
const imageExtensions = new Set([".jpg", ".jpeg", ".png", ".webp"]);

module.exports = {
  tags: ["tools"],
  cmd: ["boobs", "tetas"],
  help: ["boobs"],
  exec: async (m, Moody) => {
    console.info("[boobs] Comando recibido.");

    try {
      const chat = m.chat || m.key?.remoteJid;
      if (!chat) {
        throw new Error("No se pudo determinar el chat de destino.");
      }

      const images = fs
        .readdirSync(imageDirectory, { withFileTypes: true })
        .filter(
          (entry) =>
            entry.isFile() &&
            imageExtensions.has(path.extname(entry.name).toLowerCase()),
        )
        .map((entry) => path.join(imageDirectory, entry.name));

      if (images.length === 0) {
        return m.reply(
          "🚩 No hay imágenes en boobs.",
        );
      }

      const image = images[Math.floor(Math.random() * images.length)];
      const eventEmitter = Moody.ev;
      const pendingEvents = [];
      let messageId;
      let deliveryConfirmed = false;
      let deliveryErrorReceived = false;
      let deliveryTimer;

      const logDeliveryEvent = (type, event) => {
        if (event.key?.id !== messageId) return;

        if (type === "receipt") {
          deliveryConfirmed = true;
          console.info("[boobs] WhatsApp reportó un recibo del mensaje.");
          return;
        }

        const status = event.update?.status;
        if (typeof status === "number") {
          const statusName =
            Object.keys(WAMessageStatus).find(
              (name) => WAMessageStatus[name] === status,
            ) || `desconocido (${status})`;
          if (status === WAMessageStatus.ERROR) {
            deliveryErrorReceived = true;
            console.error("[boobs] WhatsApp marcó el envío como ERROR.");
          } else {
            console.info("[boobs] Estado informado por WhatsApp:", statusName);
          }
          if (status >= WAMessageStatus.DELIVERY_ACK) {
            deliveryConfirmed = true;
          }
        }
        if (event.update?.messageStubParameters) {
          console.warn(
            "[boobs] WhatsApp reportó un problema:",
            event.update.messageStubParameters,
          );
        }
      };
      const handleEvents = (type, events = []) => {
        for (const event of events) {
          if (messageId) {
            logDeliveryEvent(type, event);
          } else {
            pendingEvents.push({ type, event });
          }
        }
      };
      const onMessageUpdates = (events) => handleEvents("status", events);
      const onMessageReceipts = (events) => handleEvents("receipt", events);
      const cleanup = () => {
        clearTimeout(deliveryTimer);
        eventEmitter?.off?.("messages.update", onMessageUpdates);
        eventEmitter?.off?.("message-receipt.update", onMessageReceipts);
      };

      eventEmitter?.on?.("messages.update", onMessageUpdates);
      eventEmitter?.on?.("message-receipt.update", onMessageReceipts);

      let sent;
      try {
        sent = await Moody.sendMessage(
          chat,
          {
            image: fs.readFileSync(image),
            caption: `*Powered By ${BOT_CONFIG.BOT_NAME}*`,
            viewOnce: true,
          },
          { quoted: m },
        );
      } catch (error) {
        cleanup();
        throw error;
      }

      messageId = sent?.key?.id;
      console.info("[boobs] Baileys aceptó el envío:", sent?.key?.id || "sin ID");
      for (const event of pendingEvents) {
        logDeliveryEvent(event.type, event.event);
      }

      if (messageId && eventEmitter?.on) {
        deliveryTimer = setTimeout(() => {
          cleanup();
          if (!deliveryConfirmed && !deliveryErrorReceived) {
            console.warn(
              "[boobs] No se confirmó la entrega al destinatario en 15 segundos.",
            );
          }
        }, 15000);
        deliveryTimer.unref?.();
      } else {
        cleanup();
      }
    } catch (error) {
      console.error("[boobs] No se pudo enviar una imagen local:", error);
      await m.reply(
        "🚩 No pude enviar la imagen. Revisa el log del bot para ver el motivo.",
      );
    }
  },
};
