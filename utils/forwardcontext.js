const NEWSLETTER_JID_PATTERN = /^\d+@newsletter$/;
const RESOLVE_COOLDOWN_MS = 10 * 60 * 1000;

let cachedJid = null;
let pendingResolution = null;
let retryAllowedAt = 0;

function normalizeNewsletterJid(value) {
  const jid = String(value || "").trim();
  return NEWSLETTER_JID_PATTERN.test(jid) ? jid : null;
}

function normalizeInviteCode(value) {
  return String(value || "")
    .trim()
    .replace(/^https?:\/\/\S*\/channel\//i, "")
    .replace(/^\/+|\/+$/g, "");
}

function configuredJid() {
  return cachedJid || normalizeNewsletterJid(process.env.NEWSLETTER_JID);
}

async function resolveNewsletterJid(sock, inviteCode = process.env.NEWSLETTER_INVITE) {
  const direct = configuredJid();
  if (direct) return direct;
  if (Date.now() < retryAllowedAt) return null;

  const code = normalizeInviteCode(inviteCode);
  if (!code || typeof sock?.newsletterMetadata !== "function") return null;

  if (!pendingResolution) {
    pendingResolution = sock
      .newsletterMetadata("invite", code)
      .then((meta) => {
        const jid = normalizeNewsletterJid(meta?.id);
        if (!jid) throw new Error("WhatsApp no devolvió un JID de canal válido.");
        cachedJid = jid;
        console.log("[FORWARDCONTEXT] Canal resuelto:", jid);
        return jid;
      })
      .catch((error) => {
        retryAllowedAt = Date.now() + RESOLVE_COOLDOWN_MS;
        console.warn("[FORWARDCONTEXT] No se pudo resolver el canal:", error.message);
        return null;
      })
      .finally(() => {
        pendingResolution = null;
      });
  }

  return pendingResolution;
}

function buildForwardContext({ newsletterJid, newsletterName, score = 5, mentions = null }) {
  const jid = normalizeNewsletterJid(newsletterJid);
  if (!jid) return null;

  const context = {
    forwardingScore: score,
    isForwarded: true,
    forwardedNewsletterMessageInfo: {
      newsletterJid: jid,
      newsletterName: newsletterName || process.env.NEWSLETTER_NAME || "Canal oficial",
      serverMessageId: 143,
      contentType: 0,
    },
  };

  if (mentions) context.mentionedJid = mentions;
  return context;
}

function getForwardContext(opts = {}) {
  return buildForwardContext({
    ...opts,
    newsletterJid: opts.newsletterJid || configuredJid(),
  });
}

async function getForwardContextWithSocket(sock, opts = {}) {
  const jid = opts.newsletterJid
    ? normalizeNewsletterJid(opts.newsletterJid)
    : await resolveNewsletterJid(sock);

  return buildForwardContext({ ...opts, newsletterJid: jid });
}

module.exports = {
  getForwardContext,
  getForwardContextWithSocket,
  resolveNewsletterJid,
  normalizeNewsletterJid,
};