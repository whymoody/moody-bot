const axios = require("axios");

const DINO_URL =
  "https://raw.githubusercontent.com/Syllkom/MyArchive/refs/heads/main/main/index.html";
const HTML_TTL = 60 * 60 * 1000;
const MAX_HTML_SIZE = 500 * 1024;
const REQUEST_TIMEOUT = 15000;

let cachedHtml = null;
let cachedAt = 0;

function isValidHtml(html) {
  return (
    typeof html === "string" &&
    Buffer.byteLength(html, "utf8") > 0 &&
    Buffer.byteLength(html, "utf8") <= MAX_HTML_SIZE &&
    /<!DOCTYPE html|<html[\s>]/i.test(html)
  );
}

async function loadGameHtml() {
  if (cachedHtml && Date.now() - cachedAt < HTML_TTL) return cachedHtml;

  const response = await axios.get(DINO_URL, {
    responseType: "arraybuffer",
    timeout: REQUEST_TIMEOUT,
    maxContentLength: MAX_HTML_SIZE,
    maxBodyLength: MAX_HTML_SIZE,
    headers: { Accept: "text/html" },
  });
  const html = Buffer.from(response.data).toString("utf8");
  if (!isValidHtml(html)) {
    throw new Error("El archivo descargado no es HTML válido o supera el límite.");
  }

  cachedHtml = html;
  cachedAt = Date.now();
  return html;
}

async function react(m, sock, text) {
  if (typeof m.react === "function") return m.react(text);
  return sock.sendMessage(m.chat, { react: { text, key: m.key } });
}

module.exports = {
  tags: ["games"],
  cmd: ["dino", "trex", "dinorunner"],
  help: ["dino"],
  desc: "Envía el juego Dino Runner como un archivo HTML.",
  exec: async (m, sock) => {
    await react(m, sock, "⏳");

    try {
      let html;
      try {
        html = await loadGameHtml();
      } catch (error) {
        console.error("[Dino] No se pudo actualizar el juego:", error.message);
        if (!cachedHtml) throw error;
        html = cachedHtml;
      }

      await sock.sendMessage(
        m.chat,
        {
          document: Buffer.from(html, "utf8"),
          mimetype: "text/html",
          fileName: "dino-runner.html",
          caption:
            "*Dino Runner*\nDescarga y abre el archivo HTML para jugar.",
        },
        { quoted: m },
      );
      await react(m, sock, "✅");
    } catch (error) {
      console.error("[Dino Game Error]", error);
      await react(m, sock, "❌");
      return m.reply("ⓘ No se pudo cargar el juego. Intenta de nuevo en un rato.");
    }
  },
};
