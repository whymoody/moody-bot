const os = require("os");
const fs = require("fs");
const path = require("path");
const axios = require("axios");
const { pipeline } = require("stream/promises");
const { instagramGetUrl } = require("instagram-url-direct");

const VIDEO_EXTENSIONS = /\.(mp4|mov|webm|mkv)$/i;
const IMAGE_EXTENSIONS = /\.(jpg|jpeg|png|webp|gif)$/i;
const MIME_EXTENSIONS = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "video/mp4": ".mp4",
  "video/quicktime": ".mov",
  "video/webm": ".webm",
};
const EXTENSION_MIMETYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska",
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isInstagramUrl(value) {
  try {
    const hostname = new URL(value).hostname.toLowerCase();
    return hostname === "instagram.com" || hostname.endsWith(".instagram.com");
  } catch {
    return false;
  }
}

function getMediaDetails(data, index) {
  return Array.isArray(data.media_details)
    ? data.media_details[index] || {}
    : data.media_details || {};
}

function getMediaType(mediaUrl, contentType, details) {
  const urlPath = new URL(mediaUrl).pathname;
  const extension = path.extname(urlPath).toLowerCase();
  const isVideo =
    details.type === "video" ||
    contentType.startsWith("video/") ||
    VIDEO_EXTENSIONS.test(extension);
  const isImage =
    contentType.startsWith("image/") || IMAGE_EXTENSIONS.test(extension);

  if (!isVideo && !isImage) {
    throw new Error("Instagram devolvió un formato de imagen o video no compatible.");
  }

  let mediaExtension = MIME_EXTENSIONS[contentType] || extension;
  if (isVideo && !VIDEO_EXTENSIONS.test(mediaExtension)) mediaExtension = ".mp4";
  if (!isVideo && !IMAGE_EXTENSIONS.test(mediaExtension)) mediaExtension = ".jpg";

  return {
    isVideo,
    extension: mediaExtension,
    mimetype:
      (isVideo && contentType.startsWith("video/")) ||
      (!isVideo && contentType.startsWith("image/"))
        ? contentType
        : EXTENSION_MIMETYPES[mediaExtension],
  };
}

module.exports = {
  cmd: ["ig", "instagram"],
  desc: "Descarga medios de publicaciones públicas de Instagram.",
  tags: ["download"],
  exec: async (m, sock, { args = [], prefix = ".", cmd = "ig" } = {}) => {
    const jid = m.chat || m.key?.remoteJid;
    const url = args.find(isInstagramUrl);
    if (!url) {
      return sock.sendMessage(
        jid,
        {
          text: `*Uso:* ${prefix}${cmd} <link público de Instagram>`,
        },
        { quoted: m },
      );
    }

    await sock.sendMessage(
      jid,
      { text: "*Obteniendo información de Instagram...*" },
      { quoted: m },
    );

    const jobDir = path.join(
      os.tmpdir(),
      `ig-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    );
    fs.mkdirSync(jobDir, { recursive: true });

    try {
      const data = await instagramGetUrl(url);
      const mediaUrls = Array.isArray(data?.url_list)
        ? data.url_list.filter((mediaUrl) => typeof mediaUrl === "string")
        : [];

      if (mediaUrls.length === 0) {
        return sock.sendMessage(
          jid,
          {
            text: "No se pudo obtener el contenido. La publicación debe ser pública y compatible.",
          },
          { quoted: m },
        );
      }

      for (let index = 0; index < mediaUrls.length; index += 1) {
        const mediaUrl = mediaUrls[index];
        const response = await axios.get(mediaUrl, {
          responseType: "stream",
          timeout: 60000,
        });
        const contentType = String(response.headers["content-type"] || "")
          .split(";")[0]
          .toLowerCase();
        const details = getMediaDetails(data, index);
        const mediaType = getMediaType(mediaUrl, contentType, details);
        const filePath = path.join(jobDir, `instagram-${index + 1}${mediaType.extension}`);

        await pipeline(response.data, fs.createWriteStream(filePath));

        const sizeMB = fs.statSync(filePath).size / (1024 * 1024);
        const caption = data.post_info?.owner_username
          ? `Instagram · @${data.post_info.owner_username}`
          : "Instagram";

        if (sizeMB > 64) {
          await sock.sendMessage(
            jid,
            {
              document: { url: filePath },
              mimetype: mediaType.mimetype,
              fileName: path.basename(filePath),
              caption: `${caption}\nArchivo de ${sizeMB.toFixed(1)} MB`,
            },
            { quoted: m },
          );
        } else if (mediaType.isVideo) {
          await sock.sendMessage(
            jid,
            {
              video: { url: filePath },
              mimetype: mediaType.mimetype,
              caption,
            },
            { quoted: m },
          );
        } else {
          await sock.sendMessage(
            jid,
            { image: { url: filePath }, caption },
            { quoted: m },
          );
        }

        if (index < mediaUrls.length - 1) await sleep(1500);
      }
    } catch (error) {
      console.error("[INSTAGRAM DOWNLOAD]", error);
      await sock.sendMessage(
        jid,
        {
          text: "No se pudo descargar el contenido. Verifica que la publicación sea pública y vuelve a intentarlo.",
        },
        { quoted: m },
      );
    } finally {
      try {
        await fs.promises.rm(jobDir, { recursive: true, force: true });
      } catch (error) {
        console.error("[INSTAGRAM CLEANUP]", error);
      }
    }
  },
};
