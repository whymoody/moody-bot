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
const INSTAGRAM_DOCUMENT_ID = "9510064595728286";
const INSTAGRAM_COOKIES_PATH =
  process.env.INSTAGRAM_COOKIES_PATH ||
  path.join(__dirname, "../../../storage/cookies/instagram-cookies.txt");
const HIKERAPI_API_KEY = process.env.HIKERAPI_API_KEY;
const APIFY_TOKEN = process.env.APIFY_TOKEN;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isInstagramUrl(value) {
  try {
    const hostname = new URL(value).hostname.toLowerCase();
    return hostname === "instagram.com" || hostname.endsWith(".instagram.com");
  } catch {
    return false;
  }
}

function getInstagramCookieHeader() {
  if (!fs.existsSync(INSTAGRAM_COOKIES_PATH)) return "";

  const contents = fs.readFileSync(INSTAGRAM_COOKIES_PATH, "utf8");
  const cookies = new Map();
  const supportedCookies = new Set([
    "sessionid",
    "csrftoken",
    "ds_user_id",
    "mid",
    "ig_did",
    "rur",
  ]);

  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const netscapeLine = line.startsWith("#HttpOnly_")
      ? line.slice("#HttpOnly_".length)
      : line;
    const fields = netscapeLine.split("\t");

    if (fields.length >= 7) {
      const domain = fields[0].replace(/^\./, "").toLowerCase();
      const name = fields[5];
      if (
        (domain === "instagram.com" || domain.endsWith(".instagram.com")) &&
        supportedCookies.has(name)
      ) {
        cookies.set(name, fields[6]);
      }
      continue;
    }

    if (line.startsWith("#")) continue;
    for (const pair of line.split(";")) {
      const separator = pair.indexOf("=");
      if (separator < 1) continue;
      const name = pair.slice(0, separator).trim();
      const value = pair.slice(separator + 1).trim();
      if (supportedCookies.has(name) && value) cookies.set(name, value);
    }
  }

  if (!cookies.has("sessionid") || !cookies.has("csrftoken")) {
    throw new Error(
      "El archivo de cookies de Instagram debe incluir sessionid y csrftoken.",
    );
  }

  return Array.from(cookies, ([name, value]) => `${name}=${value}`).join("; ");
}

function getInstagramShortcode(url) {
  const match = new URL(url).pathname.match(/\/(?:p|reel|reels|tv)\/([^/]+)/i);
  return match?.[1];
}

async function getInstagramMedia(url, cookieHeader) {
  if (!cookieHeader) return instagramGetUrl(url);

  const shortcode = getInstagramShortcode(url);
  if (!shortcode) {
    throw new Error("El enlace de Instagram no contiene un código de publicación válido.");
  }

  const csrfToken = cookieHeader.match(/(?:^|;\s*)csrftoken=([^;]+)/)?.[1];
  const body = new URLSearchParams({
    variables: JSON.stringify({
      shortcode,
      fetch_tagged_user_count: null,
      hoisted_comment_id: null,
      hoisted_reply_id: null,
    }),
    doc_id: INSTAGRAM_DOCUMENT_ID,
  });
  const response = await axios.post(
    "https://www.instagram.com/graphql/query",
    body.toString(),
    {
      timeout: 30000,
      headers: {
        Cookie: cookieHeader,
        "X-CSRFToken": csrfToken,
        "X-IG-App-ID": "936619743392459",
        "Content-Type": "application/x-www-form-urlencoded",
        Referer: `https://www.instagram.com/p/${shortcode}/`,
      },
    },
  );
  const post = response.data?.data?.xdt_shortcode_media;
  if (!post) {
    throw new Error("Instagram no devolvió el contenido para esta sesión.");
  }

  const media = post.__typename === "XDTGraphSidecar"
    ? post.edge_sidecar_to_children?.edges?.map(({ node }) => node) || []
    : [post];
  const mediaDetails = media.map((item) => ({
    type: item.is_video ? "video" : "image",
    url: item.is_video ? item.video_url : item.display_url,
  }));
  const urlList = mediaDetails
    .map(({ url: mediaUrl }) => mediaUrl)
    .filter((mediaUrl) => typeof mediaUrl === "string");

  if (urlList.length === 0) {
    throw new Error("Instagram no devolvió archivos multimedia para esta publicación.");
  }

  return {
    url_list: urlList,
    media_details: mediaDetails,
    post_info: { owner_username: post.owner?.username },
  };
}

function getHikerApiMediaItem(item) {
  const isVideo =
    item.media_type === 2 ||
    Boolean(item.video_url) ||
    (Array.isArray(item.video_versions) && item.video_versions.length > 0);
  const versionUrl = isVideo
    ? item.video_url || item.video_versions?.[0]?.url
    : item.image_versions?.[0]?.url;
  const mediaUrl = versionUrl || item.thumbnail_url;

  return mediaUrl
    ? { type: isVideo ? "video" : "image", url: mediaUrl }
    : null;
}

async function getHikerApiMedia(url) {
  const response = await axios.get("https://api.hikerapi.com/v1/media/by/url", {
    params: { url },
    headers: { "x-access-key": HIKERAPI_API_KEY },
    timeout: 30000,
  });
  const post = response.data;
  const mediaItems = Array.isArray(post.resources) && post.resources.length > 0
    ? post.resources
    : [post];
  const mediaDetails = mediaItems.map(getHikerApiMediaItem).filter(Boolean);

  if (mediaDetails.length === 0) {
    throw new Error("HikerAPI no devolvió enlaces multimedia compatibles.");
  }

  return {
    url_list: mediaDetails.map(({ url: mediaUrl }) => mediaUrl),
    media_details: mediaDetails,
    post_info: { owner_username: post.user?.username },
  };
}

function getApifyMediaItem(item) {
  if (Array.isArray(item.slides) && item.slides.length > 0) {
    return item.slides
      .map((slide) => {
        const isVideo =
          slide.type === "video" ||
          Boolean(slide.videoUrl || slide.sourceVideoUrl);
        const mediaUrl = isVideo
          ? slide.videoUrl || slide.sourceVideoUrl
          : slide.imageUrl || slide.sourceImageUrl;

        return mediaUrl
          ? { type: isVideo ? "video" : "image", url: mediaUrl }
          : null;
      })
      .filter(Boolean);
  }

  const isVideo =
    ["reel", "video", "igtv"].includes(item.postType) ||
    Boolean(item.videoUrl || item.sourceVideoUrl);
  const mediaUrl = isVideo
    ? item.videoUrl || item.sourceVideoUrl
    : item.coverUrl || item.sourceCoverUrl;

  return mediaUrl ? [{ type: isVideo ? "video" : "image", url: mediaUrl }] : [];
}

async function getApifyMedia(url) {
  const response = await axios.post(
    "https://api.apify.com/v2/acts/memo23~instagram-video-downloader/run-sync-get-dataset-items",
    {
      posts: [url],
      maxItems: 1,
      storeFiles: false,
    },
    {
      headers: { Authorization: `Bearer ${APIFY_TOKEN}` },
      params: { timeout: 180, format: "json" },
      timeout: 190000,
    },
  );
  const post = Array.isArray(response.data) ? response.data[0] : null;
  if (!post) {
    throw new Error("Apify no devolvió resultados para esta publicación.");
  }
  if (post.error) {
    throw new Error(post.message || `El actor de Apify reportó: ${post.error}`);
  }

  const mediaDetails = getApifyMediaItem(post);
  if (mediaDetails.length === 0) {
    throw new Error("Apify no devolvió enlaces multimedia compatibles.");
  }

  return {
    url_list: mediaDetails.map(({ url: mediaUrl }) => mediaUrl),
    media_details: mediaDetails,
    post_info: { owner_username: post.username || post.ownerUsername },
  };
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
          text: `*Uso:* ${prefix}${cmd} <link de Instagram>`,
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
      let data;
      if (APIFY_TOKEN) {
        data = await getApifyMedia(url);
      } else if (HIKERAPI_API_KEY) {
        try {
          data = await getHikerApiMedia(url);
        } catch (error) {
          if (error.response?.status !== 402) throw error;

          await sock.sendMessage(
            jid,
            {
              text: "HikerAPI respondió HTTP 402 (cuota agotada o saldo requerido). Intentaré el extractor local.",
            },
            { quoted: m },
          );
          try {
            data = await getInstagramMedia(url, getInstagramCookieHeader());
          } catch (fallbackError) {
            console.error(
              "[INSTAGRAM LOCAL FALLBACK]",
              fallbackError.message,
            );
            return sock.sendMessage(
              jid,
              {
                text: "HikerAPI requiere revisar saldo o cuota y también falló el extractor local. Añade saldo/renueva la cuota en HikerAPI o quita HIKERAPI_API_KEY para dejar de usarlo.",
              },
              { quoted: m },
            );
          }
        }
      } else {
        data = await getInstagramMedia(url, getInstagramCookieHeader());
      }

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
      console.error("[INSTAGRAM DOWNLOAD]", error.message);
      await sock.sendMessage(
        jid,
        {
          text:
            APIFY_TOKEN && error.response?.status === 402
              ? "Apify respondió HTTP 402. Revisa el saldo/cuota y el precio del actor o quita APIFY_TOKEN para dejar de usarlo."
              : "No se pudo descargar. Verifica el enlace; si la publicación es privada, la sesión configurada debe tener acceso.",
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
