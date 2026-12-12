const { exec } = require("child_process");
const os = require("os");
const fs = require("fs");
const path = require("path");
const axios = require("axios");
const { pipeline } = require("stream/promises");
const { ConvertMiles } = require("../../../utils/index");
const { BOT_CONFIG } = require("../../../utils/config.json");

const APIFY_TOKEN = process.env.APIFY_TOKEN;
const TIKTOK_COOKIES = path.resolve(
  process.env.TIKTOK_COOKIES_PATH ||
    path.join(__dirname, "../../../storage/cookies/tiktok-cookies.txt"),
);

/* ─── TIPOGRAFÍA SMALL CAPS ─── */
const SMALL_CAPS_MAP = {
  a: "ᴀ", b: "ʙ", c: "ᴄ", d: "ᴅ", e: "ᴇ", f: "ғ", g: "ɢ", h: "ʜ", i: "ɪ", j: "ᴊ",
  k: "ᴋ", l: "ʟ", m: "ᴍ", n: "ɴ", o: "ᴏ", p: "ᴘ", q: "q", r: "ʀ", s: "ꜱ", t: "ᴛ",
  u: "ᴜ", v: "ᴠ", w: "ᴡ", x: "x", y: "ʏ", z: "ᴢ",
  A: "ᴀ", B: "ʙ", C: "ᴄ", D: "ᴅ", E: "ᴇ", F: "ғ", G: "ɢ", H: "ʜ", I: "ɪ", J: "ᴊ",
  K: "ᴋ", L: "ʟ", M: "ᴍ", N: "ɴ", O: "ᴏ", P: "ᴘ", Q: "q", R: "ʀ", S: "ꜱ", T: "ᴛ",
  U: "ᴜ", V: "ᴠ", W: "ᴡ", X: "x", Y: "ʏ", Z: "ᴢ",
  "á": "á", "é": "é", "í": "í", "ó": "ó", "ú": "ú", "ñ": "ñ",
  "Á": "á", "É": "é", "Í": "í", "Ó": "ó", "Ú": "ú", "Ñ": "ñ",
};

function toSmallCaps(text) {
  return String(text ?? "")
    .split("")
    .map((c) => SMALL_CAPS_MAP[c] || c)
    .join("");
}

function cookiesArg() {
  return fs.existsSync(TIKTOK_COOKIES)
    ? `--cookies "${TIKTOK_COOKIES}"`
    : "";
}

module.exports = {
  tags: ["download"],
  args: ["url"],
  cmd: ["tiktok", "tt", "tiktokdl"],
  help: ["tiktok"],
  exec: async (m, Moody, { args }) => {
    const url = args.find((arg) => arg.includes("tiktok.com"));
    if (!url) return m.reply("*∙ Ingresa un enlace válido de TikTok.*");

    await m.reply(
      APIFY_TOKEN
        ? "*Obteniendo y descargando...*"
        : "*Obteniendo información y descargando...*",
    );

    const jobDir = path.join(
      os.tmpdir(),
      `tt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    );
    fs.mkdirSync(jobDir, { recursive: true });

    if (APIFY_TOKEN) {
      try {
        await descargarConApify(url, jobDir, m, Moody);
      } catch (error) {
        console.error("[TIKTOK APIFY]", error.message);
        const message =
          error.response?.status === 402
            ? "Apify respondió HTTP 402. Revisa el saldo/cuota y el precio del actor; no se intentó otra descarga."
            : `No se pudo descargar desde Apify: ${error.message}`;
        await m.reply(message);
      } finally {
        await fs.promises.rm(jobDir, { recursive: true, force: true });
      }
      return;
    }

    const comandoInfo = `yt-dlp --impersonate chrome ${cookiesArg()} --dump-json --no-playlist "${url}"`;

    exec(
      comandoInfo,
      { timeout: 60000, maxBuffer: 1024 * 1024 * 10 },
      async (errInfo, stdoutInfo, stderrInfo) => {
        let data = null;
        let esFoto = false;

        if (!errInfo) {
          for (const line of stdoutInfo.split("\n")) {
            try {
              const parsed = JSON.parse(line.trim());
              if (parsed) {
                data = parsed;
                break;
              }
            } catch (_) {}
          }
        }

        if (errInfo || !data) {
          const errorMsg = (stderrInfo || errInfo?.message || "").toLowerCase();
          if (
            errorMsg.includes("unsupported url") ||
            errorMsg.includes("no video formats found")
          ) {
            esFoto = true;
            console.log(
              "[TIKTOK] Post de fotos detectado. yt-dlp no lo soporta, usando gallery-dl...",
            );
          } else {
            console.error("[TIKTOK INFO ERR]", stderrInfo || errInfo?.message);
            fs.rm(jobDir, { recursive: true, force: true }, () => {});
            if (/log in|login|sign in|cookies|not comfortable/i.test(errorMsg)) {
              return m.reply(
                "TikTok pide iniciar sesión para ver este contenido.\n" +
                  `_Actualiza las cookies en:_ ${TIKTOK_COOKIES}`,
              );
            }
            return m.reply(
              "No se pudo obtener el video. Asegúrate de que el enlace sea público.",
            );
          }
        }

        let txtdlauto = null;
        if (data) {
          let duracion = "0s";
          if (Number.isFinite(data.duration) && data.duration > 0) {
            const min = Math.floor(data.duration / 60);
            const seg = Math.floor(data.duration % 60);
            duracion = min > 0 ? `${min}m ${seg}s` : `${seg}s`;
          }

          txtdlauto = toSmallCaps(`	╭  ✦ TikTok Download ✦  ╮\n
 *◦ Nombre :* ${data.uploader || "Desconocido"}
 *◦ Usuario :* @${data.uploader_id || "Desconocido"}
 *◦ Duración :* ${duracion}
 *◦ Reproducido :* ${ConvertMiles(data.view_count || 0)}
 *◦ Likes :* ${ConvertMiles(data.like_count || 0)}
 *◦ Comentarios :* ${ConvertMiles(data.comment_count || 0)}
 *◦ Compartido :* ${ConvertMiles(data.repost_count || 0)}\n
	╭  ✦ Music Info ✦  ╮\n
 *◦ Música :* ${data.track || "Original Sound"}\n
> ʟɪɢʜᴛᴡᴇɪɢʜᴛ ᴡᴀʙᴏᴛ ᴍᴀᴅᴇ ʙʏ ${BOT_CONFIG.CREATOR_NAME} ©`);
        }

        if (esFoto) {
          await ejecutarGalleryDl(url, jobDir, m, Moody, txtdlauto);
        } else {
          await ejecutarYtDlpDescarga(url, jobDir, m, Moody, txtdlauto);
        }
      },
    );
  },
};

async function descargarConApify(url, jobDir, m, Moody) {
  const response = await axios.post(
    "https://api.apify.com/v2/acts/parsebird~tiktok-video-downloader/run-sync-get-dataset-items",
    {
      startUrls: [url],
      maxItems: 1,
      storageType: "apify",
    },
    {
      headers: { Authorization: `Bearer ${APIFY_TOKEN}` },
      params: { timeout: 180, format: "json" },
      timeout: 190000,
    },
  );
  const post = Array.isArray(response.data) ? response.data[0] : null;
  if (!post) {
    throw new Error("Apify no devolvió resultados para este enlace.");
  }
  if (post.status !== "succeeded") {
    throw new Error(
      post.message ||
        post.error ||
        `El actor terminó con estado: ${post.status || "desconocido"}.`,
    );
  }
  if (typeof post.downloadUrl !== "string" || !post.downloadUrl) {
    throw new Error(
      "Apify no devolvió downloadUrl. Revisa el almacenamiento y la salida del actor.",
    );
  }

  const duration = Number(post.durationSeconds);
  const durationText =
    Number.isFinite(duration) && duration > 0
      ? `${Math.floor(duration / 60)}m ${Math.floor(duration % 60)}s`
      : "0s";

  const caption = toSmallCaps(`	╭  ✦ TikTok Download ✦  ╮\n
 *◦ Nombre :* ${post.authorNickname || "Desconocido"}
 *◦ Usuario :* @${post.authorUsername || "Desconocido"}
 *◦ Duración :* ${durationText}
 *◦ Reproducido :* ${ConvertMiles(post.playCount || 0)}
 *◦ Likes :* ${ConvertMiles(post.likeCount || 0)}
 *◦ Comentarios :* ${ConvertMiles(post.commentCount || 0)}
 *◦ Compartido :* ${ConvertMiles(post.shareCount || 0)}\n
	╭  ✦ Music Info ✦  ╮\n
 *◦ Música :* ${post.musicTitle || "Original Sound"}\n
> ʟɪɢʜᴛᴡᴇɪɢʜᴛ ᴡᴀʙᴏᴛ ᴍᴀᴅᴇ ʙʏ ${BOT_CONFIG.CREATOR_NAME} ©`);

  const mediaUrl = new URL(post.downloadUrl);
  if (mediaUrl.protocol !== "https:" || mediaUrl.hostname !== "api.apify.com") {
    throw new Error("Apify devolvió un enlace de descarga no válido.");
  }
  const filePath = path.join(jobDir, "tt_media_1.mp4");
  const download = await axios.get(mediaUrl.href, {
    responseType: "stream",
    timeout: 90000,
  });
  await pipeline(download.data, fs.createWriteStream(filePath));
  await enviarArchivo(filePath, caption, m, Moody);
}

async function ejecutarYtDlpDescarga(url, jobDir, m, Moody, caption) {
  const outputTemplate = path
    .join(jobDir, "tt_media_%(id)s_%(autonumber)s.%(ext)s")
    .replace(/\\/g, "/");
  const comandoDescarga = `yt-dlp --impersonate chrome ${cookiesArg()} "${url}" -o "${outputTemplate}" --no-playlist --retries 3 --fragment-retries 3`;

  try {
    await new Promise((resolve, reject) => {
      exec(
        comandoDescarga,
        { timeout: 120000, maxBuffer: 1024 * 1024 * 10 },
        (err, stdout, stderr) => {
          if (err) {
            const combined = (stdout || "") + (stderr || "");
            const completa =
              /\[download\]\s+100%/.test(combined) ||
              /has already been downloaded/i.test(combined);
            if (err || !completa) {
              console.error("[TIKTOK DL]", err?.message, combined.slice(-400));
              return reject(new Error("Error al descargar el video."));
            }
          }
          resolve();
        },
      );
    });

    const files = fs.existsSync(jobDir)
      ? fs
          .readdirSync(jobDir)
          .filter((f) => f.startsWith("tt_media_") && !f.endsWith(".part"))
      : [];

    if (files.length === 0) throw new Error("No se generó ningún archivo.");

    for (const fileName of files) {
      const filePath = path.join(jobDir, fileName);
      await enviarArchivo(
        filePath,
        caption || "*Video descargado*",
        m,
        Moody,
      );
    }
  } catch (e) {
    console.error("[TIKTOK YTDLP]", e);
    m.reply(`${e.message}`);
  } finally {
    fs.rm(jobDir, { recursive: true, force: true }, () => {});
  }
}

async function ejecutarGalleryDl(url, jobDir, m, Moody, captionBase) {
  const cookiesFlag = cookiesArg();

  const comandoGallery = `gallery-dl ${cookiesFlag} -d "${jobDir.replace(/\\/g, "/")}" -o "directory=[]" -o "filename={num}.{extension}" "${url}"`;

  try {
    await new Promise((resolve) => {
      exec(
        comandoGallery,
        { timeout: 120000, maxBuffer: 1024 * 1024 * 10 },
        (err, stdout, stderr) => {
          if (stdout) console.log("SALIDA DE GALLERY-DL:", stdout);
          if (err) console.error("ERROR DE GALLERY-DL:", err.message);
          if (stderr) console.error("STDERR DE GALLERY-DL:", stderr);
          resolve();
        },
      );
    });

    const files = listarArchivos(jobDir);
    if (files.length === 0) {
      return m.reply(
        "No se pudieron descargar las imágenes. El post puede ser privado o requerir cookies.",
      );
    }

    const caption =
      captionBase ||
      toSmallCaps(`	╭  ✦ TikTok Download ✦  ╮\n\n *◦ Tipo :* Post de fotos\n *◦ Archivos :* ${files.length}\n\n> ʟɪɢʜᴛᴡᴇɪɢʜᴛ ᴡᴀʙᴏᴛ ᴍᴀᴅᴇ ʙʏ ${BOT_CONFIG.CREATOR_NAME} ©`);

    for (const filePath of files) {
      await enviarArchivo(filePath, caption, m, Moody);
    }
  } catch (e) {
    console.error("[TIKTOK GALLERY]", e);
    m.reply(`Error al descargar las fotos: ${e.message}`);
  } finally {
    fs.rm(jobDir, { recursive: true, force: true }, () => {});
  }
}

async function enviarArchivo(filePath, caption, m, Moody) {
  const fileName = path.basename(filePath);
  try {
    const buffer = fs.readFileSync(filePath);
    const sizeMB = buffer.length / (1024 * 1024);
    const isVideo = /\.(mp4|mov|webm|mkv)$/i.test(fileName);
    const isImage = /\.(jpg|jpeg|png|webp)$/i.test(fileName);
    if (!isVideo && !isImage) return;

    const styledCaption = toSmallCaps(caption || "*Video descargado*");

    if (sizeMB > 64) {
      const lower = fileName.toLowerCase();
      let docMimetype = "application/octet-stream";
      if (lower.endsWith(".mp4")) docMimetype = "video/mp4";
      else if (lower.endsWith(".jpg") || lower.endsWith(".jpeg"))
        docMimetype = "image/jpeg";
      else if (lower.endsWith(".webp")) docMimetype = "image/webp";
      else if (lower.endsWith(".png")) docMimetype = "image/png";

      await Moody.sendMessage(
        m.chat,
        {
          document: buffer,
          mimetype: docMimetype,
          fileName: fileName,
          caption: toSmallCaps(
            `${caption || "*Video descargado*"}\n\n_Archivo de ${sizeMB.toFixed(1)}MB enviado como documento_`,
          ),
        },
        { quoted: m },
      );
    } else if (isVideo) {
      await Moody.sendMessage(
        m.chat,
        { video: buffer, caption: styledCaption },
        { quoted: m },
      );
    } else {
      await Moody.sendMessage(
        m.chat,
        { image: buffer, caption: styledCaption },
        { quoted: m },
      );
    }
  } catch (e) {
    console.error(`[TIKTOK SEND FAIL] ${fileName}:`, e.message);
  }
}

function listarArchivos(dir) {
  const resultados = [];
  const extValidas = /\.(mp4|mov|webm|mkv|jpg|jpeg|png|webp)$/i;

  function walk(current) {
    let items;
    try {
      items = fs.readdirSync(current, { withFileTypes: true });
    } catch (_) {
      return;
    }
    for (const item of items) {
      const full = path.join(current, item.name);
      if (item.isDirectory()) walk(full);
      else if (extValidas.test(item.name) && !item.name.endsWith(".part"))
        resultados.push(full);
    }
  }
  walk(dir);
  return resultados;
	}
