const ytdl = require("@distube/ytdl-core");
const os = require("os");
const fs = require("fs");
const path = require("path");
const { pipeline } = require("stream/promises");
const { ConvertMiles } = require("../../../utils/index");
const { BOT_CONFIG } = require("../../../utils/config.json");

let youtubeAgent;
let cookiesWarningShown = false;

function getYoutubeAgent() {
  if (youtubeAgent) return youtubeAgent;

  const cookiesPath = process.env.YOUTUBE_COOKIES_PATH || "/storage/youtube-cookies.json";
  let cookiesData;
  try {
    cookiesData = fs.readFileSync(cookiesPath, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    if (!cookiesWarningShown) {
      console.warn(`[YOUTUBE] Cookies not found at ${cookiesPath}; trying without authentication.`);
      cookiesWarningShown = true;
    }
    return undefined;
  }

  let cookies;
  try {
    cookies = JSON.parse(cookiesData);
  } catch (error) {
    throw new Error(`[YOUTUBE] Cookies file must contain valid JSON: ${error.message}`);
  }

  if (!Array.isArray(cookies)) {
    throw new Error("[YOUTUBE] Cookies file must contain a JSON array.");
  }

  youtubeAgent = ytdl.createAgent(cookies);
  console.log("[YOUTUBE] YouTube cookies loaded.");
  return youtubeAgent;
}

function chooseVideoFormat(formats) {
  const mp4Formats = formats.filter(
    (format) => format.container === "mp4" && format.hasAudio && format.hasVideo
  );
  const formatsUnder720p = mp4Formats.filter(
    (format) => !format.height || format.height <= 720
  );
  const candidates = formatsUnder720p.length ? formatsUnder720p : mp4Formats;

  return candidates.length
    ? ytdl.chooseFormat(candidates, { quality: "highest" })
    : null;
}

function formatDuration(value) {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return "Desconocida";

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = Math.floor(seconds % 60);

  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`
    : `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function safeFileName(title) {
  return title
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
    .replace(/[. ]+$/g, "")
    .slice(0, 100) || "youtube-video";
}

module.exports = {
  tags: ["download"],
  args: ["url"],
  cmd: ["ytdl", "yt", "youtube", "yutu"],
  help: ["youtube"],
  exec: async (m, Moody, { args }) => {
    const url = args.find((arg) => ytdl.validateURL(arg));
    if (!url) return m.reply("*∙ Ingresa un enlace válido de YouTube.*");

    await m.reply("*Obteniendo información del video...*");

    let jobDir;
    try {
      const agent = getYoutubeAgent();
      const agentOptions = agent ? { agent } : {};
      const info = await ytdl.getInfo(url, agentOptions);
      const details = info.videoDetails;
      const format = chooseVideoFormat(info.formats);

      if (!format) {
        return m.reply("No se encontró un formato MP4 descargable para este video.");
      }

      const title = details.title || "Desconocido";
      const fileName = `${safeFileName(title)}.mp4`;
      const duration = formatDuration(details.lengthSeconds);
      const channel = details.author && details.author.name || "Desconocido";
      const views = ConvertMiles(Number(details.viewCount) || 0);
      const likes = ConvertMiles(Number(details.likes) || 0);
      const caption = `	╭  ✦ YouTube Download ✦  ╮\n
 *◦ Título :* ${title}
 *◦ Canal :* ${channel}
 *◦ Duración :* ${duration}
 *◦ Vistas :* ${views}
 *◦ Likes :* ${likes}\n
> ʟɪɢʜᴛᴡᴇɪɢʜᴛ ᴡᴀʙᴏᴛ ᴍᴀᴅᴇ ʙʏ ${BOT_CONFIG.CREATOR_NAME} ©`;

      await m.reply(
        `*Descargando:* ${title}\n*Calidad:* ${format.qualityLabel || "MP4"}`
      );

      jobDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "yt-"));
      const filePath = path.join(jobDir, fileName);
      const downloadStream = ytdl.downloadFromInfo(info, { format, ...agentOptions });
      const timeout = setTimeout(
        () => downloadStream.destroy(new Error("Se agotó el tiempo de descarga")),
        600000
      );

      try {
        await pipeline(downloadStream, fs.createWriteStream(filePath));
      } finally {
        clearTimeout(timeout);
      }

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
      console.error("[YOUTUBE DL]", error);
      await m.reply(
        "Error al descargar el video. Puede ser privado, tener restricciones o YouTube estar bloqueando la conexión del servidor."
      );
    } finally {
      if (jobDir) {
        try {
          await fs.promises.rm(jobDir, { recursive: true, force: true });
        } catch (error) {
          console.error("[YOUTUBE CLEANUP]", error);
        }
      }
    }
  },
};
