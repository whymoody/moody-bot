const PLATFORM_ALIASES = {
  ig: "instagram",
  instagram: "instagram",
  insta: "instagram",
  tt: "tiktok",
  tiktok: "tiktok",
  fb: "facebook",
  facebook: "facebook",
  face: "facebook",
  yt: "youtube",
  youtube: "youtube",
  tw: "twitter",
  x: "twitter",
  twitter: "twitter",
  gh: "github",
  github: "github",
  th: "threads",
  threads: "threads",
  sc: "snapchat",
  snapchat: "snapchat",
};

const PLATFORM_LABELS = {
  instagram: "Instagram",
  tiktok: "TikTok",
  facebook: "Facebook",
  youtube: "YouTube",
  twitter: "Twitter/X",
  github: "GitHub",
  threads: "Threads",
  snapchat: "Snapchat",
};

const PLATFORM_HOSTS = {
  instagram: "instagram.com",
  tiktok: "tiktok.com",
  facebook: "facebook.com",
  youtube: "youtube.com",
  twitter: "x.com",
  github: "github.com",
  threads: "threads.net",
  snapchat: "snapchat.com",
};

function normalizeUsername(platform, input) {
  let username = String(input || "").trim();
  if (!username || !PLATFORM_HOSTS[platform]) return "";

  const hasProtocol = /^https?:\/\//i.test(username);
  const inputHost = username
    .replace(/^https?:\/\//i, "")
    .split(/[/?#]/, 1)[0]
    .replace(/^www\./i, "")
    .toLowerCase();
  const isKnownHost = Object.values(PLATFORM_HOSTS).some(
    (host) => inputHost === host || inputHost.endsWith(`.${host}`),
  );

  if (hasProtocol || isKnownHost) {
    let url;
    try {
      url = new URL(hasProtocol ? username : `https://${username}`);
    } catch {
      return "";
    }

    const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    const expectedHost = PLATFORM_HOSTS[platform];
    if (hostname !== expectedHost && !hostname.endsWith(`.${expectedHost}`)) {
      return "";
    }

    const segments = url.pathname.split("/").filter(Boolean);
    if (platform === "snapchat" && segments[0]?.toLowerCase() === "add") {
      segments.shift();
    }
    if (
      platform === "youtube" &&
      ["c", "channel", "user"].includes(segments[0]?.toLowerCase())
    ) {
      segments.shift();
    }
    username = segments[0] || "";
  } else {
    username = username.split(/[/?#]/, 1)[0];
  }

  return username.replace(/^@/, "").trim();
}

function isValidUsername(username) {
  return (
    typeof username === "string" &&
    username.length >= 2 &&
    username.length <= 30 &&
    /^[a-zA-Z0-9._-]+$/.test(username)
  );
}

function parseSocialProfiles(value) {
  if (!value) return {};

  const profiles = typeof value === "string" ? JSON.parse(value) : value;
  if (!profiles || typeof profiles !== "object" || Array.isArray(profiles)) {
    throw new TypeError("Los perfiles sociales guardados no tienen un formato valido.");
  }

  const result = {};
  for (const platform of Object.keys(PLATFORM_LABELS)) {
    const username = profiles[platform];
    if (username === undefined || username === null || username === "") continue;
    if (!isValidUsername(username)) {
      throw new TypeError(`El usuario guardado para ${platform} no es valido.`);
    }
    result[platform] = username;
  }
  return result;
}

function formatSocialLines(value) {
  const profiles = parseSocialProfiles(value);
  return Object.entries(PLATFORM_LABELS)
    .filter(([platform]) => profiles[platform])
    .map(
      ([platform, label]) => `• *${label}:* ${profiles[platform]}`,
    );
}

module.exports = {
  PLATFORM_ALIASES,
  PLATFORM_LABELS,
  formatSocialLines,
  isValidUsername,
  normalizeUsername,
  parseSocialProfiles,
};
