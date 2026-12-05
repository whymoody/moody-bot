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
const AUDIO_LIMIT_SEC = 25;        // duración máxima del audio (el sticker se corta a 6 s en el cliente)
const SESSION_TTL_SEC = 60;        // segundos para emparejar foto + audio
const MAX_STICKER_BYTES = 880 * 1024;

const sessions = new Map();        // `${chat}:${sender}` -> { sticker, animated, timer }

/* ==================== HELPERS DE MEDIA ==================== */
function describeMedia(content, downloadFn) {
  if (!content) return null;
  const map = {
    stickerMessage: 'sticker',
    imageMessage: 'image',
    videoMessage: 'video',
    audioMessage: 'audio',
  };
  for (const [field, kind] of Object.entries(map)) {
    const part = content[field];
    if (part) return { kind, seconds: Number(part.seconds || 0), animated: Boolean(part.isAnimated), download: downloadFn };
  }
  return null;
}

function extractMedia(sock, msg) {
  const fetchBuf = (m) =>
    downloadMediaMessage(m, 'buffer', {}, { logger: sock.logger, reuploadRequest: sock.updateMediaMessage });

  const content = normalizeMessageContent(msg.message);
  const direct = describeMedia(content, () => fetchBuf(msg));
  if (direct) return direct;

  const ctx = content?.extendedTextMessage?.contextInfo;
  if (!ctx?.quotedMessage) return null;

  return describeMedia(
    normalizeMessageContent(ctx.quotedMessage),
    () => fetchBuf({ key: { remoteJid: msg.key.remoteJid, id: ctx.stanzaId, participant: ctx.participant }, message: ctx.quotedMessage })
  );
}

/* ==================== FFMPEG WRAPPER ==================== */
async function runFfmpeg(input, inExt, outExt, args) {
  const tag = crypto.randomBytes(6).toString('hex');
  const src = path.join(os.tmpdir(), `as_${tag}.${inExt}`);
  const dst = path.join(os.tmpdir(), `as_${tag}_out.${outExt}`);
  try {
    await fs.writeFile(src, input);
    await execFileAsync(FFMPEG_PATH, ['-y', '-i', src, ...args, dst], { maxBuffer: 32 * 1024 * 1024 });
    return await fs.readFile(dst);
  } finally {
    await fs.unlink(src).catch(() => {});
    await fs.unlink(dst).catch(() => {});
  }
}

/* ==================== CONSTRUCCIÓN DEL STICKER ==================== */
const SCALE_FILTER = 'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000,setsar=1';

async function videoToWebp(buf) {
  const attempts = [[10, 50], [8, 36], [6, 24], [5, 16]];
  let out = null;
  for (const [fps, q] of attempts) {
    out = await runFfmpeg(buf, 'mp4', 'webp', [
      '-t', String(AUDIO_LIMIT_SEC), '-vf', `fps=${fps},${SCALE_FILTER}`,
      '-c:v', 'libwebp', '-lossless', '0', '-compression_level', '6', '-q:v', String(q),
      '-loop', '0', '-preset', 'picture', '-an', '-vsync', '0',
    ]);
    if (out.length <= MAX_STICKER_BYTES) break;
  }
  return out;
}

async function imageToWebp(buf) {
  return runFfmpeg(buf, 'jpg', 'webp', [
    '-vf', SCALE_FILTER, '-c:v', 'libwebp', '-lossless', '0', '-q:v', '80', '-an',
  ]);
}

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

async function buildSticker(buf, kind, pack, author) {
  let webp = buf;
  if (kind === 'video') webp = await videoToWebp(buf);
  else if (kind === 'image') webp = await imageToWebp(buf);
  const img = new WebP.Image();
  await img.load(webp);
  img.exif = buildExif(pack, author);
  return img.save(null);
}

/* ==================== AUDIO (VOICE NOTE) ==================== */
async function buildVoiceNote(buf, ext, fallbackSec = 0) {
  const data = await runFfmpeg(buf, ext, 'ogg', [
    '-vn', '-map', '0:a:0', '-t', String(AUDIO_LIMIT_SEC),
    '-af', 'aresample=48000:async=1:first_pts=0',
    '-c:a', 'libopus', '-b:a', '48k', '-vbr', 'on', '-compression_level', '10',
    '-ac', '1', '-ar', '48000', '-application', 'audio', '-avoid_negative_ts', 'make_zero',
    '-f', 'ogg',
  ]);
  if (data.length < 200) throw new Error('Audio vacío o demasiado corto');
  const seconds = Math.max(1, Math.min(AUDIO_LIMIT_SEC, Math.round(Number(fallbackSec) || 5)));
  return { data, seconds };
}

async function prepareAudioMessage(sock, voice) {
  const prepared = await prepareWAMessageMedia(
    { audio: voice.data, mimetype: 'audio/ogg; codecs=opus' },
    { upload: sock.waUploadToServer, logger: sock.logger }
  );
  if (!prepared?.audioMessage?.url) throw new Error('No se pudo subir el audio.');
  if (!prepared.audioMessage.seconds) prepared.audioMessage.seconds = voice.seconds;
  return prepared.audioMessage;
}

/* ==================== PARCHE DEL PROTOBUF ==================== */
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

    const origFrom = Msg.StickerMessage.fromObject;
    if (typeof origFrom === 'function') {
      Msg.StickerMessage.fromObject = function (obj) {
        const out = origFrom.call(this, obj);
        if (obj?.audioMessage) {
          out.audioMessage = Msg.AudioMessage?.fromObject ? Msg.AudioMessage.fromObject(obj.audioMessage) : obj.audioMessage;
        }
        return out;
      };
    }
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

  const origMsgFrom = Msg.fromObject;
  if (typeof origMsgFrom === 'function') {
    Msg.fromObject = function (obj) {
      const out = origMsgFrom.call(this, obj);
      if (obj?.audioStickerMessage) {
        const inner = obj.audioStickerMessage.message || obj.audioStickerMessage;
        const innerAudio = obj.audioStickerMessage.message?.stickerMessage?.audioMessage;
        if (inner?.stickerMessage && innerAudio) inner.stickerMessage.audioMessage = innerAudio;
        out.audioStickerMessage = { message: inner };
        delete out.stickerMessage;
        if (inner) Object.setPrototypeOf(out, inner);
      }
      return out;
    };
  }

  Msg.__audioStickerPatched = true;
}

async function sendAudioSticker(sock, chatId, stickerBuf, animated, audioMessage) {
  patchProtobuf(proto); // se parchea una sola vez (idempotente)

  const prepared = await prepareWAMessageMedia(
    { sticker: stickerBuf, isAnimated: animated },
    { upload: sock.waUploadToServer }
  );
  prepared.stickerMessage.isAnimated = Boolean(animated);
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
  cmd: ['sticker-audio', 'saudio', 'audiosticker', 'sa'],
  help: ['sticker-audio'],
  exec: async (m, Moody, { prefix, cmd, arg, body }) => {
    const sessionKey = `${m.chat}:${m.sender}`;
    const active = sessions.get(sessionKey);
    const cmdName = prefix + cmd;
    const args = String(arg || '').trim();
    const { pack, author } = resolveMetadata({ arg, body, prefix, cmd });

    // --- cancelar sesión ---
    if (/^(cancel|stop)$/i.test(args)) {
      if (!active) return m.reply('❌ No hay una sesión activa.');
      clearTimeout(active.timer);
      sessions.delete(sessionKey);
      return m.reply('✅ Sesión cancelada.');
    }

    // --- detectar medio (propio o citado) ---
    const media = extractMedia(Moody, m);

    if (!media) {
      return m.reply(
        `*Sticker con sonido*\n\n` +
          `• Responde a un *video* con *${cmdName}* → sticker animado con su propio audio.\n` +
          `• Responde a una *foto* o *sticker* con *${cmdName}* → luego responde a un audio/video con *${cmdName}* (en ${SESSION_TTL_SEC}s).\n` +
          `• Pack: *${cmdName} MiPack|MiNombre*\n` +
          `• Cancelar: *${cmdName} cancel*`
      );
    }

    // --- sesión activa + audio/video de respuesta → fusionar ---
    if (active && (media.kind === 'audio' || media.kind === 'video')) {
      await react(Moody, m, '⏳');
      try {
        const voice = await buildVoiceNote(await media.download(), media.kind === 'video' ? 'mp4' : 'ogg', media.seconds);
        const audioMessage = await prepareAudioMessage(Moody, voice);
        await sendAudioSticker(Moody, m.chat, active.sticker, active.animated, audioMessage);
        clearTimeout(active.timer);
        sessions.delete(sessionKey);
        await react(Moody, m, '✅');
      } catch (e) {
        await react(Moody, m, '❌');
        m.reply(`❌ Error al procesar el audio: ${e.message}`);
      }
      return;
    }

    // --- audio sin sesión previa ---
    if (media.kind === 'audio') {
      return m.reply(`Primero envía una foto/sticker con *${cmdName}*, luego responde al audio.`);
    }

    // --- construir sticker ---
    await react(Moody, m, '⏳');

    try {
      const original = await media.download();
      const stickerBuf = await buildSticker(original, media.kind, pack, author);
      const isAnimated = media.kind === 'video' || (media.kind === 'sticker' && media.animated);

      // Si es video, intentar usar su propio audio directamente.
      if (media.kind === 'video') {
        try {
          const voice = await buildVoiceNote(original, 'mp4', media.seconds);
          const audioMessage = await prepareAudioMessage(Moody, voice);
          await sendAudioSticker(Moody, m.chat, stickerBuf, true, audioMessage);
          await react(Moody, m, '✅');
          return;
        } catch {
          // Sin audio usable (o falló la subida) → abrir sesión para esperar uno.
        }
      }

      // Abrir sesión para esperar audio.
      if (active) clearTimeout(active.timer);
      const timer = setTimeout(() => {
        if (sessions.delete(sessionKey)) {
          Moody.sendMessage(m.chat, { text: '⏰ Sesión de sticker con audio expirada.' }, { quoted: m });
        }
      }, SESSION_TTL_SEC * 1000);

      sessions.set(sessionKey, { sticker: stickerBuf, animated: isAnimated, timer });

      await m.reply(
        `✅ Sticker creado.\n\n` +
          `Ahora responde a un *audio* o *video* con *${cmdName}* para añadirle sonido.\n` +
          `Tienes ${SESSION_TTL_SEC} segundos.`
      );
    } catch (e) {
      await react(Moody, m, '❌');
      m.reply(`❌ Error al crear el sticker: ${e.message}`);
    }
  },
};