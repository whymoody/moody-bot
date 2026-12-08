const crypto = require('crypto');
const { execFile } = require('child_process');
const { promisify } = require('util');
const fs = require('fs/promises');
const path = require('path');
const os = require('os');
const WebP = require('node-webpmux');
const {
  proto,
  prepareWAMessageMedia,
  downloadMediaMessage,
  normalizeMessageContent,
} = require('@whiskeysockets/baileys');
const { resolveFfmpegPath } = require('../../../utils/ffmpeg');

const execFileAsync = promisify(execFile);
const FFMPEG_PATH = resolveFfmpegPath();

/* ==================== CONFIG ==================== */
const AUDIO_LIMIT_SEC = 25;      // Duración máxima del audio (WhatsApp corta a 6s al reproducir)
const MAX_STICKER_BYTES = 880 * 1024;

/* ==================== DESCARGA DE MEDIA ==================== */
function extractVideo(sock, msg) {
  const fetchBuf = (m) =>
    downloadMediaMessage(m, 'buffer', {}, { logger: sock.logger, reuploadRequest: sock.updateMediaMessage });
  const match = (content, download) =>
    content?.videoMessage
      ? { download, seconds: Number(content.videoMessage.seconds || 0) }
      : null;

  const content = normalizeMessageContent(msg.message);
  const direct = match(content, () => fetchBuf(msg));
  if (direct) return direct;

  const ctx = content?.extendedTextMessage?.contextInfo;
  if (!ctx?.quotedMessage) return null;

  return match(normalizeMessageContent(ctx.quotedMessage), () =>
    fetchBuf({
      key: { remoteJid: msg.key.remoteJid, id: ctx.stanzaId, participant: ctx.participant },
      message: ctx.quotedMessage,
    })
  );
}

/* ==================== FFMPEG ==================== */
async function runFfmpeg(input, inExt, outExt, args) {
  const tag = crypto.randomBytes(6).toString('hex');
  const src = path.join(os.tmpdir(), `sa_${tag}.${inExt}`);
  const dst = path.join(os.tmpdir(), `sa_${tag}_out.${outExt}`);
  try {
    await fs.writeFile(src, input);
    try {
      await execFileAsync(FFMPEG_PATH, ['-y', '-i', src, ...args, dst], { maxBuffer: 64 * 1024 * 1024 });
    } catch (e) {
      if (e?.code === 'ENOENT') {
        throw new Error(
          `ffmpeg no está disponible (probado: ${FFMPEG_PATH}). Instálalo o define FFMPEG_PATH.`
        );
      }
      const detail = String(e?.stderr || e?.message || '')
        .trim()
        .split('\n')
        .filter(Boolean)
        .pop();
      throw new Error(detail ? `ffmpeg: ${detail.slice(0, 180)}` : 'ffmpeg no pudo procesar el archivo.');
    }
    return await fs.readFile(dst);
  } finally {
    await fs.unlink(src).catch(() => {});
    await fs.unlink(dst).catch(() => {});
  }
}

/* ==================== WEBP ANIMADO (VIDEO → STICKER) ==================== */
const SCALE_FILTER =
  'scale=512:512:force_original_aspect_ratio=decrease,' +
  'format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000,setsar=1';

async function videoToWebp(buf) {
  const attempts = [[10, 50], [8, 36], [6, 24], [5, 16], [4, 12]];
  let out = null;
  for (const [fps, q] of attempts) {
    out = await runFfmpeg(buf, 'mp4', 'webp', [
      '-t', String(AUDIO_LIMIT_SEC),
      '-vf', `fps=${fps},${SCALE_FILTER}`,
      '-c:v', 'libwebp',
      '-lossless', '0',
      '-compression_level', '6',
      '-q:v', String(q),
      '-loop', '0',
      '-preset', 'picture',
      '-an',
      '-vsync', '0',
    ]);
    if (out.length <= MAX_STICKER_BYTES) break;
  }
  return out;
}

/* ==================== AUDIO (VIDEO → OPUS/OGG) ==================== */
async function videoToVoiceNote(buf, fallbackSec = 5) {
  const data = await runFfmpeg(buf, 'mp4', 'ogg', [
    '-vn',
    '-map', '0:a:0',
    '-t', String(AUDIO_LIMIT_SEC),
    '-af', 'aresample=48000:async=1:first_pts=0',
    '-c:a', 'libopus',
    '-b:a', '48k',
    '-vbr', 'on',
    '-compression_level', '10',
    '-ac', '1',
    '-ar', '48000',
    '-application', 'audio',
    '-avoid_negative_ts', 'make_zero',
    '-f', 'ogg',
  ]);
  if (data.length < 200) throw new Error('El video no tiene audio utilizable.');
  const seconds = Math.max(1, Math.min(AUDIO_LIMIT_SEC, Math.round(Number(fallbackSec) || 5)));
  return { data, seconds };
}

/* ==================== AUDIO DEL STICKER ==================== */
async function prepareAudioMessage(sock, voice) {
  const prepared = await prepareWAMessageMedia(
    { audio: voice.data, mimetype: 'audio/ogg; codecs=opus' },
    { upload: sock.waUploadToServer, logger: sock.logger }
  );
  if (!prepared?.audioMessage?.url) throw new Error('No se pudo subir el audio.');
  if (!prepared.audioMessage.seconds) prepared.audioMessage.seconds = voice.seconds;
  return prepared.audioMessage;
}

/* ==================== METADATA DEL STICKER (EXIF) ==================== */
function buildExif(pack, author) {
  const meta = {
    'sticker-pack-id': `audio.${crypto.randomBytes(4).toString('hex')}`,
    'sticker-pack-name': pack,
    'sticker-pack-publisher': author,
    emojis: [''],
  };
  const header = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57,
    0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
  ]);
  const json = Buffer.from(JSON.stringify(meta), 'utf-8');
  const exif = Buffer.concat([header, json]);
  exif.writeUIntLE(json.length, 14, 4);
  return exif;
}

async function applyExif(webpBuf, pack, author) {
  const img = new WebP.Image();
  await img.load(webpBuf);
  img.exif = buildExif(pack, author);
  return img.save(null);
}

/* ==================== PARCHE PROTOBUF ==================== */
function patchProtobuf(root) {
  const Msg = root?.Message;
  if (!Msg || Msg.__audioStickerPatched) return;

  if (Msg.StickerMessage) {
    const origEncode = Msg.StickerMessage.encode;
    Msg.StickerMessage.encode = function (message, writer) {
      const audio = message?.audioMessage;
      if (!audio || !Msg.AudioMessage) return origEncode.call(this, message, writer);

      delete message.audioMessage;
      try {
        const w = origEncode.call(this, message, writer);
        // Campo 26 de StickerMessage (tag 210): audio embebido del sticker.
        Msg.AudioMessage.encode(audio, w.uint32((26 << 3) | 2).fork()).ldelim();
        return w;
      } finally {
        message.audioMessage = audio;
      }
    };
  }

  const origMsgEncode = Msg.encode;
  Msg.encode = function (message, writer) {
    const wrapper = message?.audioStickerMessage;
    if (!wrapper || !Msg.FutureProofMessage) return origMsgEncode.call(this, message, writer);

    const ownSticker = Object.prototype.hasOwnProperty.call(message, 'stickerMessage')
      ? message.stickerMessage
      : undefined;
    delete message.stickerMessage;
    delete message.audioStickerMessage;
    try {
      const w = origMsgEncode.call(this, message, writer);
      // Campo 134 de Message (tag 1074): FutureProofMessage con el sticker + audio.
      Msg.FutureProofMessage.encode(wrapper, w.uint32((134 << 3) | 2).fork()).ldelim();
      return w;
    } finally {
      message.audioStickerMessage = wrapper;
      if (ownSticker !== undefined) message.stickerMessage = ownSticker;
    }
  };

  Msg.__audioStickerPatched = true;
}

/* ==================== ENVÍO ==================== */
async function sendAudioSticker(sock, chatId, stickerBuf, audioMessage) {
  patchProtobuf(proto);

  const prepared = await prepareWAMessageMedia(
    { sticker: stickerBuf, isAnimated: true },
    { upload: sock.waUploadToServer }
  );
  prepared.stickerMessage.isAnimated = true;
  prepared.stickerMessage.width = 512;
  prepared.stickerMessage.height = 512;
  prepared.stickerMessage.audioMessage = audioMessage;

  await sock.relayMessage(
    chatId,
    {
      __proto__: prepared,
      audioStickerMessage: { message: prepared },
      messageContextInfo: { messageSecret: crypto.randomBytes(32) },
    },
    {}
  );
}

/* ==================== COMPATIBILIDAD CON EL BOT ==================== */
async function react(sock, m, emoji) {
  try {
    if (typeof m.react === 'function') return await m.react(emoji);
    await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } });
  } catch {
    // Reaccionar es opcional: nunca debe romper el comando.
  }
}

function resolveMetadata({ arg, body, prefix, cmd }) {
  const command = `${prefix || ''}${cmd || ''}`;
  let raw = typeof arg === 'string' ? arg : '';
  if (typeof body === 'string') {
    const text = body.trim();
    if (command && text.toLowerCase().startsWith(command.toLowerCase())) {
      raw = text.slice(command.length).trim();
    } else if (!/\s/.test(text)) {
      raw = '';
    }
  }
  const [pack, author] = String(raw).split('|').map((value) => (value || '').trim());
  return {
    pack: pack || global.stickpack || 'Mi Bot',
    author: author || global.stickauth || 'Moody',
  };
}

/* ==================== COMANDO ==================== */
module.exports = {
  tags: ['sticker'],
  cmd: ['sticker-audio2', 'saudio2', 'audiosticker2', 'sa2'],
  help: ['sticker-audio2'],
  exec: async (m, Moody, { prefix, cmd, arg, body }) => {
    const cmdName = prefix + cmd;

    // 1. Detectar video (directo o citado)
    const video = extractVideo(Moody, m);
    if (!video) {
      return m.reply(
        `*Sticker con audio*\n\n` +
          `Responde a un *video* con *${cmdName}* y lo convertiré en un sticker con su propio audio.\n\n` +
          `• *Uso:* responde al video con *${cmdName}*\n` +
          `• *Pack:* *${cmdName} MiPack|MiNombre*`
      );
    }

    const { pack, author } = resolveMetadata({ arg, body, prefix, cmd });
    await react(Moody, m, '');

    try {
      const videoBuf = await video.download();
      if (!videoBuf?.length) {
        await react(Moody, m, '');
        return m.reply(' No se pudo descargar el video.');
      }

      // 2. Convertir video → WebP animado
      const webp = await videoToWebp(videoBuf);
      const finalWebp = await applyExif(webp, pack, author);

      // 3. Convertir el audio del video → Opus
      let voice;
      try {
        voice = await videoToVoiceNote(videoBuf, video.seconds);
      } catch {
        // Si el video no tiene audio, envía el sticker sin sonido como fallback.
        await Moody.sendMessage(m.chat, { sticker: finalWebp }, { quoted: m });
        await react(Moody, m, '⚠️');
        return m.reply('⚠️ El video no tenía audio, se envió como sticker animado normal.');
      }

      // 4. Subir el audio: sin esto el AudioMessage va vacío y el sticker no suena.
      let audioMessage;
      try {
        audioMessage = await prepareAudioMessage(Moody, voice);
      } catch (e) {
        console.error('[sticker-audio] audio upload:', e);
        await Moody.sendMessage(m.chat, { sticker: finalWebp }, { quoted: m });
        await react(Moody, m, '⚠️');
        return m.reply(`⚠️ No se pudo subir el audio, se envió como sticker animado normal.\n_${e.message}_`);
      }

      // 5. Enviar sticker + audio en un solo mensaje
      await sendAudioSticker(Moody, m.chat, finalWebp, audioMessage);
      await react(Moody, m, '');
    } catch (e) {
      console.error('[sticker-audio]', e);
      await react(Moody, m, '');
      return m.reply(`❌ Error: ${e.message}`);
    }
  },
};