const fs = require("fs");
const path = require("path");

const { BASE_URL, BOT_CONFIG } = require("../../../utils/config.json");
const { findRegisteredUser } = require("../../../utils/userLookup");
const { ConvertMiles } = require("../../../utils/index");
const { getCountryInfo } = require("../../../utils/country");
const { fetchAbout } = require("../../../utils/whatsapp");
const { formatSocialLines } = require("../../../utils/socialProfiles");

const WAIFUS_DATABASE = path.join(__dirname, "../gacha/data/waifus.json");

// 👇 MAPA DE LETRAS PARA LA FUENTE PEQUEÑA
function toSmallCaps(text) {
    const map = {
        a: "ᴀ", b: "ʙ", c: "ᴄ", d: "ᴅ", e: "ᴇ", f: "ғ", g: "ɢ", h: "ʜ",
        i: "ɪ", j: "ᴊ", k: "ᴋ", l: "ʟ", m: "ᴍ", n: "ɴ", o: "ᴏ", p: "ᴘ",
        q: "q", r: "ʀ", s: "ꜱ", t: "ᴛ", u: "ᴜ", v: "ᴠ", w: "ᴡ", x: "x",
        y: "ʏ", z: "ᴢ",
    };
    return String(text).toLowerCase().replace(/[a-z]/g, (letter) => map[letter]);
}

// 👇 FUNCIÓN PARA FORMATEAR LA HORA (09:00 -> 9:00 a. m.)
function formatTime(time) {
    if (time === undefined || time === null || time === "") return "";
    if (typeof time === "number") {
        const h = Math.floor(time / 60);
        const m = time % 60;
        const ampm = h >= 12 ? "p. m." : "a. m.";
        const formattedHour = h % 12 || 12;
        return `${formattedHour}:${String(m).padStart(2, "0")} ${ampm}`;
    }
    if (typeof time === "string" && time.includes(":")) {
        const [h, m] = time.split(":");
        const hour = parseInt(h, 10);
        const ampm = hour >= 12 ? "p. m." : "a. m.";
        const formattedHour = hour % 12 || 12;
        return `${formattedHour}:${m} ${ampm}`;
    }
    return String(time);
}

// 👇 ABREVIATURAS DE LOS DÍAS EN INGLÉS
const DAYS_MAP = {
    MONDAY: "Mon",
    TUESDAY: "Tue",
    WEDNESDAY: "Wed",
    THURSDAY: "Thu",
    FRIDAY: "Fri",
    SATURDAY: "Sat",
    SUNDAY: "Sun",
};

function normalize(jid = "") {
    return String(jid).split("@")[0].split(":")[0].replace(/\D/g, "");
}

function loadWaifus() {
    if (!fs.existsSync(WAIFUS_DATABASE)) return [];
    const data = JSON.parse(fs.readFileSync(WAIFUS_DATABASE, "utf8"));
    return Array.isArray(data) ? data : [];
}

function formatNumber(value) {
    return ConvertMiles(Number(value) || 0);
}

async function resolveBio(user, phoneJid, who, sock) {
    const stored = String(user?.bio || "").trim();
    if (stored) return stored;
    const targets = [String(phoneJid || "").includes("@") ? phoneJid : null, who];
    const { about } = await fetchAbout(sock, targets);
    return about || "Sin biografía";
}

async function resolvePhoneJid(who, m, sock) {
    const isSelf = normalize(who) === normalize(m.sender);
    const candidates = isSelf
        ? [m.key?.senderPn, m.senderPn, m.key?.participantPn, m.participantPn, who]
        : [m.quoted?.senderPn, m.quoted?.key?.senderPn, m.quoted?.participantPn, m.quoted?.key?.participantPn, who];

    for (const candidate of candidates) {
        if (!candidate) continue;
        const jid = String(candidate).split(":")[0];
        if (jid.endsWith("@s.whatsapp.net") || jid.endsWith("@c.us")) return jid;
        if (/^\d{8,15}$/.test(jid)) return `${jid}@s.whatsapp.net`;
    }

    const lid = candidates.find((candidate) => String(candidate).endsWith("@lid"));
    const getPNForLID = sock?.signalRepository?.lidMapping?.getPNForLID;
    if (lid && getPNForLID) {
        try {
            const phoneJid = await getPNForLID.call(sock.signalRepository.lidMapping, lid);
            if (phoneJid) {
                const jid = String(phoneJid).split(":")[0];
                return jid.includes("@") ? jid : `${jid}@s.whatsapp.net`;
            }
        } catch (error) {
            console.warn("[perfil] No se pudo resolver el número desde el LID:", error.message);
        }
    }
    return who;
}

module.exports = {
    cmd: ["ava", "avatar", "perfil", "profile"],
    help: ["perfil"],
    tags: ["perfil"],

    exec: async (m, Moody, { prefix, cmd, args }) => {
        try {
            const who = m.quoted ? m.quoted.sender : m.mentionedJid?.[0] || m.sender;
            const target = await findRegisteredUser(who, Moody);
            const user = target?.user || {};

            const phoneJid = await resolvePhoneJid(who, m, Moody);
            const contactJids = [
                who,
                phoneJid,
                m.key?.participant,
                m.key?.participantAlt,
                m.key?.remoteJidAlt,
            ];
            let isVerified = contactJids.some(
                (jid) => Boolean(jid && Moody.store?.contacts?.[jid]?.verifiedName),
            );
            let countryText = "Privado / Oculto";

            if (phoneJid.endsWith("@s.whatsapp.net") || phoneJid.endsWith("@c.us")) {
                const country = await getCountryInfo(phoneJid);
                countryText = `${country.number || "-"} ( ${country.name || "Desconocido"} ${country.emoji || ""} )`;
            }

            const name = await Moody.getName(who);
            const displayName = String(name || "").trim();
            const hasDisplayName = displayName && !["no disponible", "desconocido"].includes(displayName.toLowerCase());

            const profileMentionJid = phoneJid.includes("@") ? phoneJid : who;
            const profileDisplayName = hasDisplayName ? displayName : `@${normalize(phoneJid) || normalize(who) || "usuario"}`;

            const perfil = await Moody.profilePictureUrl(who, "image").catch(
                () => "https://telegra.ph/file/288dfd6336e8854cf144b.jpg"
            );

            const bio = await resolveBio(user, phoneJid, who, Moody);

            const balance = Number(user.balance) || 0;
            const bank = Number(user.bank) || 0;
            const total = balance + bank;

            const ownerIds = new Set([who, phoneJid].map(normalize).filter(Boolean));
            const waifus = loadWaifus();
            const seenWaifus = new Set();
            const userWaifus = waifus.filter((waifu) => {
                if (!waifu.owner || !ownerIds.has(normalize(waifu.owner))) return false;
                const key = String(waifu.id ?? waifu.name ?? "");
                if (seenWaifus.has(key)) return false;
                seenWaifus.add(key);
                return true;
            });

            const waifuCount = userWaifus.length;
            const waifuValue = userWaifus.reduce((total, waifu) => total + (Number(waifu.value) || 0), 0);
            const warnings = Number(user.warning) || 0;
            const totalValor = waifuValue;

            let marriedText = "Soltero/a";
            let mentions = [profileMentionJid];

            if (user.married_id || user.married_boolean) {
                const partnerJid = user.married_id;
                const marriedDate = user.married_date ? new Date(user.married_date).toLocaleDateString("es-ES") : null;
                const dateText = marriedDate ? ` [ *${marriedDate}* ]` : "";

                if (partnerJid) {
                    marriedText = `@${normalize(partnerJid)}${dateText}`;
                    mentions.push(partnerJid);
                } else {
                    marriedText = `Casado/a${dateText}`;
                }
            }

            // 👇 EXTRACCIÓN COMPLETA DE DATOS DE WHATSAPP BUSINESS (DEFINITIVO)
            let businessText = "";
            try {
                const bizProfile = await Moody.getBusinessProfile(who).catch(() => null);

                if (bizProfile) {
                    const lines = [];
                    let hasData = false;
                    isVerified = isVerified || !!bizProfile.verifiedName;
                    const headerBiz = `${toSmallCaps("Perfil")} - ${toSmallCaps("Business")} ${isVerified ? "✓" : ""} `;

                    // 1. Descripción
                    if (bizProfile.description) {
                        if (!hasData) lines.push(headerBiz);
                        lines.push(`${toSmallCaps("Descripción")} · ${toSmallCaps(bizProfile.description)}`);
                        hasData = true;
                    }

                    // 2. Dirección
                    if (bizProfile.address) {
                        if (!hasData) lines.push(headerBiz);
                        lines.push(`${toSmallCaps("Dirección")} · ${toSmallCaps(bizProfile.address)}`);
                        hasData = true;
                    }

                    // 3. Categoría (Soporte para múltiples)
                    let categoryText = "";
                    if (Array.isArray(bizProfile.categories) && bizProfile.categories.length > 0) {
                        categoryText = bizProfile.categories.map(c => toSmallCaps(c)).join(", ");
                    } else if (bizProfile.category) {
                        categoryText = toSmallCaps(bizProfile.category);
                    }

                    if (categoryText) {
                        if (!hasData) lines.push(headerBiz);
                        lines.push(`${toSmallCaps("Categoría")} · ${categoryText}`);
                        hasData = true;
                    }

                    // 4. Correo Electrónico
                    if (bizProfile.email) {
                        if (!hasData) lines.push(headerBiz);
                        lines.push(`${toSmallCaps("Email")} · ${toSmallCaps(bizProfile.email)}`);
                        hasData = true;
                    }

                    // 5. Sitios Web (múltiples)
                    if (bizProfile.website && bizProfile.website.length > 0) {
                        if (!hasData) lines.push(headerBiz);
                        lines.push(`${toSmallCaps("Sitio web")} · ${bizProfile.website.join(" | ")}`);
                        hasData = true;
                    }

                    // 6. HORARIOS Y CITAS
                    const hoursConfig = bizProfile.business_hours?.config || bizProfile.business_hours?.business_config;
                    const hoursArray = hoursConfig
                        ? (Array.isArray(hoursConfig) ? hoursConfig : [hoursConfig])
                        : [];
                    const businessHoursMode = String(bizProfile.business_hours?.mode || "").toUpperCase();
                    const isAppointmentOnly = bizProfile.appointment_only === true ||
                                              bizProfile.appointment_only === "true" ||
                                              bizProfile.is_appointment_only === true ||
                                              bizProfile.is_appointment_only === "true" ||
                                              bizProfile.business_hours?.appointment_only === true ||
                                              bizProfile.business_hours?.appointment_only === "true" ||
                                              businessHoursMode === "APPOINTMENT_ONLY";

                    // Plantilla de 7 días
                    const weekDays = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
                    const schedule = {};
                    weekDays.forEach(day => {
                        schedule[day] = { mode: "CLOSED", open: null, close: null };
                    });

                    if (hoursArray.length > 0) {
                        const dayMap = {
                            0: "SUNDAY", 1: "MONDAY", 2: "TUESDAY", 3: "WEDNESDAY",
                            4: "THURSDAY", 5: "FRIDAY", 6: "SATURDAY",
                            SUN: "SUNDAY", MON: "MONDAY", TUE: "TUESDAY", WED: "WEDNESDAY",
                            THU: "THURSDAY", FRI: "FRIDAY", SAT: "SATURDAY"
                        };

                        hoursArray.forEach(h => {
                            if (!h) return;
                            const rawDay = h.day_of_week ?? h.day;
                            let dayKey = typeof rawDay === "number"
                                ? dayMap[rawDay]
                                : dayMap[String(rawDay).toUpperCase()];
                            if (!dayKey) dayKey = String(rawDay).toUpperCase();

                            if (schedule[dayKey]) {
                                const rawMode = String(h.mode || "").toUpperCase();
                                let mode = rawMode;
                                if (rawMode === "APPOINTMENT_ONLY") mode = "APPOINTMENT";
                                else if (rawMode === "SPECIFIC_HOURS") mode = "OPEN";
                                else if (rawMode === "OPEN_24H") mode = "OPEN_24H";

                                schedule[dayKey] = {
                                    mode: mode || "CLOSED",
                                    open: h.open_time ?? null,
                                    close: h.close_time ?? null
                                };
                            }
                        });
                    }

                    if (!hasData) lines.push(headerBiz);

                    if (isAppointmentOnly) {
                        lines.push(`${toSmallCaps("Aviso")} · ${toSmallCaps("Solo con cita previa")}`);
                    }

                    lines.push(`${toSmallCaps("Horario")} ·`);

                    weekDays.forEach(day => {
                        const config = schedule[day];
                        const dayStr = DAYS_MAP[day] || day;
                        const mode = config.mode;

                        // Si el día o el negocio es solo con cita
                        if (mode === "APPOINTMENT" || isAppointmentOnly) {
                            lines.push(`  - ${toSmallCaps(dayStr)}: ${toSmallCaps("Solo con cita")}`);
                        }
                        else if (mode === "OPEN_24H") {
                            lines.push(`  - ${toSmallCaps(dayStr)}: ${toSmallCaps("Abierto 24 horas")}`);
                        }

                        else if (mode === "OPEN" && config.open !== null && config.close !== null) {
                            lines.push(`  - ${toSmallCaps(dayStr)}: ${formatTime(config.open)} - ${formatTime(config.close)}`);
                        }
                    });

                    hasData = true;

                    if (hasData) {
                        businessText = `\n${lines.join("\n")}\n`;
                    }
                }
            } catch (err) {
                console.error("[perfil] Error obteniendo Business:", err);
            }

            let socialsText = "";
            try {
                const socialLines = formatSocialLines(user.socials);
                if (socialLines.length) {
                    socialsText = `\n*Redes sociales:*\n${socialLines.join("\n")}\n`;
                }
            } catch (error) {
                console.error("[perfil] Error leyendo redes sociales:", error);
            }

            const messageProfile =
                `           ${toSmallCaps("Perfil")}\n\n` +
                `*${toSmallCaps("Nombre")} :* ${toSmallCaps(profileDisplayName)}\n` +
                `*${toSmallCaps("Bio")} :* ${toSmallCaps(bio)}\n` +
                `*${toSmallCaps("Verificado")} :* ${toSmallCaps(isVerified ? "Sí" : "No")}\n` +
                `*${toSmallCaps("Numero")} :* ${toSmallCaps(countryText)}\n` +
                `*${toSmallCaps("Cumpleaños")} :* ${toSmallCaps(user.birthday || "No definido")}\n` +
                `*${toSmallCaps("Género")} :* ${toSmallCaps(user.gender || "No definido")}\n` +
                `*${toSmallCaps("Harem")} :* ${formatNumber(waifuCount)}\n` +
                `*${toSmallCaps("Valor total")} :* ${BOT_CONFIG.MONEY_SYMBOL}${formatNumber(totalValor)}\n` +
                `*${toSmallCaps("Casado/a")} :* ${marriedText}\n` +
                `*${toSmallCaps("Warning")} :* ${warnings}\n` +
                `*${toSmallCaps("Saldo")} :* ${BOT_CONFIG.MONEY_SYMBOL}${formatNumber(total)} ${toSmallCaps(BOT_CONFIG.MONEY_NAME)}\n` +
                businessText + // <--- SECCIÓN BUSSINES
                socialsText +
                `\n> *${toSmallCaps("Powered By")} ${BOT_CONFIG.BOT_NAME}*`;

            return await Moody.sendMessage(
                m.chat,
                {
                    image: { url: perfil },
                    caption: messageProfile,
                    mentions: mentions
                },
                { quoted: m }
            );

        } catch (error) {
            console.error("[perfil] Error:", error);
            return m.reply("Ocurrió un error al consultar el perfil.");
        }
    }
};