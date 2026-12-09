const os = require("os");
const fs = require("fs");
const path = require("path");
const axios = require("axios");
const { pipeline } = require("stream/promises");
const { BOT_CONFIG } = require("../../../utils/config.json");

function isYoutubeUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;

    const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    if (hostname === "youtu.be") return url.pathname.length > 1;
    if (
      hostname !== "youtube.com" &&
      hostname !== "m.youtube.com" &&
      hostname !== "music.youtube.com" &&
      hostname !== "youtube-nocookie.com"
    ) {
      return false;
    }

    return (
      (url.pathname === "/watch" && url.searchParams.has("v")) ||
      /^\/(shorts|embed|live)\//.test(url.pathname)
    );
  } catch {
    return false;
  }
}

function getCobaltEndpoint() {
  const configuredUrl = process.env.COBALT_API_URL && process.env.COBALT_API_URL.trim();
  if (!configuredUrl) throw new Error("COBALT_API_URL is not configured.");

  const endpoint = new URL(configuredUrl);
  if (endpoint.protocol !== "https:" && endpoint.protocol !== "http:") {
    throw new Error("COBALT_API_URL must use HTTP or HTTPS.");
  }
  if (
    endpoint.username ||
    endpoint.password ||
    endpoint.search ||
    endpoint.hash ||
    (endpoint.pathname !== "/" && endpoint.pathname !== "")
  ) {
    throw new Error("COBALT_API_URL must be the Cobalt instance base URL.");
  }

  return `${endpoint.origin}/`;
}

function safeFileName(value) {
  const name = value
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
    .replace(/[. ]+$/g, "")
    .slice(0, 100);
  return name || "youtube-video";
}

function getVideoTitle(filename) {
  if (typeof filename !== "string" || !filename.trim()) return "youtube-video";
  const basename = filename.replace(/\\/g, "/").split("/").pop();
  return safeFileName(path.parse(basename).name);
}

function getDownloadUrl(result) {
  if (!result || typeof result.url !== "string") {
    throw new Error("Cobalt returned no download URL.");
  }

  const url = new URL(result.url);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Cobalt returned an unsupported download URL.");
  }

  return url.href;
}

module.exports = {
  tags: ["download"],
  args: ["url"],
  cmd: ["ytdl", "yt", "youtube", "yutu"],
  help: ["youtube"],
  exec: async (m, Moody, { args }) => {
    const url = args.find(isYoutubeUrl);
    if (!url) return m.reply("*∙ Ingresa un enlace válido de YouTube.*");

    let cobaltEndpoint;
    try {
      cobaltEndpoint = getCobaltEndpoint();
    } catch (error) {
      console.error("[COBALT CONFIG]", error.message);
      return m.reply("Configura COBALT_API_URL con una instancia de Cobalt propia o autorizada.");
    }

    await m.reply("*Obteniendo el video a través de Cobalt...*");

    let jobDir;
    try {
      const headers = {
        Accept: "application/json",
        "Content-Type": "application/json",
      };
      if (process.env.COBALT_API_KEY) {
        headers.Authorization = `Api-Key ${process.env.COBALT_API_KEY}`;
      }

      const response = await axios.post(
        cobaltEndpoint,
        {
          url,
          videoQuality: "720",
          youtubeVideoCodec: "h264",
          youtubeVideoContainer: "mp4",
          alwaysProxy: true,
          localProcessing: "disabled",
          filenameStyle: "pretty",
        },
        { headers, timeout: 60000 }
      );
      const result = response.data;

      if (!result || typeof result.status !== "string") {
        throw new Error("Cobalt returned an invalid response.");
      }
      if (result.status === "error") {
        const code =
          result.error && typeof result.error.code === "string"
            ? result.error.code
            : "unknown";
        console.warn("[COBALT DL] API error:", code);
        return m.reply(`Cobalt no pudo procesar el video (${code}).`);
      }
      if (result.status !== "tunnel") {
        console.warn("[COBALT DL] Unsupported response status:", result.status);
        return m.reply(
          "Cobalt no devolvió un enlace de descarga por túnel. Revisa la configuración de tu instancia."
        );
      }

      const downloadUrl = getDownloadUrl(result);
      const title = getVideoTitle(result.filename);
      const fileName = `${title}.mp4`;
      const caption = `🎥 *${title}*\n\n> ʟɪɢʜᴛᴡᴇɪɢʜᴛ ᴡᴀʙᴏᴛ ᴍᴀᴅᴇ ʙʏ ${BOT_CONFIG.CREATOR_NAME} ©`;

      await m.reply(`*Descargando:* ${title}\n*Calidad:* 720p`);

      jobDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "cobalt-"));
      const filePath = path.join(jobDir, fileName);
      const videoResponse = await axios.get(downloadUrl, {
        responseType: "stream",
        timeout: 600000,
        maxContentLength: 512 * 1024 * 1024,
      });
      await pipeline(videoResponse.data, fs.createWriteStream(filePath));

      const sizeMB = (await fs.promises.stat(filePath)).size / (1024 * 1024);
      if (sizeMB > 64) {
        await Moody.sendMessage(
          m.chat,
          {
            document: { url: filePath },
            mimetype: "video/mp4",
            fileName,
            caption: `${caption}\n\n_Archivo de ${sizeMB.toFixed(1)}MB enviado como documento_`,
          },
          { quoted: m }
        );
        return;
      }

      await Moody.sendMessage(
        m.chat,
        { video: { url: filePath }, caption },
        { quoted: m }
      );
    } catch (error) {
      const status = error.response && error.response.status;
      if (error.response) {
        console.error("[COBALT DL] HTTP response:", {
          status,
          data: error.response.data,
        });
      } else {
        console.error("[COBALT DL] Error:", error.message);
      }
      if (status === 401 || status === 403) {
        await m.reply("La instancia de Cobalt requiere una clave válida. Revisa COBALT_API_KEY.");
      } else if (status === 429) {
        await m.reply("La instancia de Cobalt alcanzó su límite de solicitudes. Intenta más tarde.");
      } else {
        await m.reply("Error al descargar el video con Cobalt. Revisa la instancia e intenta de nuevo.");
      }
    } finally {
      if (jobDir) {
        try {
          await fs.promises.rm(jobDir, { recursive: true, force: true });
        } catch (error) {
          console.error("[COBALT CLEANUP]", error.message);
        }
      }
    }
  },
};
