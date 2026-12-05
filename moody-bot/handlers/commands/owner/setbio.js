const { jidNormalizedUser } = require("@whiskeysockets/baileys");
const { isOwner } = require("../../../utils/isOwner");

function normalizeJid(jid) {
    return String(jid || "")
        .split(":")[0]
        .split("@")[0]
        .replace(/\D/g, "");
}

module.exports = {
    cmd: ["setbio"],
    help: ["setbio"],
    args: ["texto"],
    desc: "Cambia la bio/estado de WhatsApp del bot (solo owner)",
    tags: ["owner"],
    owner: true,
    exec: async (m, Moody, { args = [], prefix = ".", cmd = "setbio" } = {}) => {
        if (!(await isOwner(m, Moody))) {
            return m.reply("*Este comando solo puede utilizarlo el owner.*");
        }

        const status = args.join(" ").trim();
        if (!status) {
            return m.reply(`Escribe la bio que quieres establecer.\nEjemplo: ${prefix + cmd} Siempre en línea`);
        }

        try {
            await Moody.updateProfileStatus(status);
        } catch (error) {
            console.error("[SETBIO] No se pudo actualizar la bio:", error);
            return m.reply(`No se pudo actualizar la bio: ${error.message || "error desconocido"}`);
        }

        const botJid = Moody.user?.id;
        if (!botJid || typeof Moody.fetchStatus !== "function") {
            return m.reply("✅ Info (bio) enviada a WhatsApp.\n\n_No pude verificarla porque esta versión de la conexión no expone fetchStatus._");
        }

        try {
            const normalizedBotJid = jidNormalizedUser(botJid);
            let confirmedStatus;
            for (let attempt = 0; attempt < 3; attempt++) {
                if (attempt > 0) {
                    await new Promise((resolve) => setTimeout(resolve, 1000));
                }

                const statuses = await Moody.fetchStatus(normalizedBotJid);
                const profileStatus = statuses?.find(
                    (profile) => normalizeJid(profile.id) === normalizeJid(normalizedBotJid),
                ) || statuses?.[0];
                confirmedStatus = profileStatus?.status?.status;
                if (confirmedStatus === status) break;
            }

            if (confirmedStatus !== status) {
                console.warn("[SETBIO] WhatsApp no devolvió el texto de Info; puede ser una limitación de la consulta del propio perfil.");
                return m.reply("✅ Info (bio) enviada a WhatsApp.\n\n_WhatsApp no devolvió la confirmación de lectura; revisa tu perfil para comprobarlo._");
            }

            return m.reply("✅ Info (bio) de WhatsApp actualizada y verificada correctamente.");
        } catch (error) {
            console.error("[SETBIO] No se pudo verificar la bio en WhatsApp:", error);
            return m.reply("✅ Info (bio) enviada a WhatsApp.\n\n_No se pudo verificar automáticamente; revisa tu perfil para comprobarlo._");
        }
    },
};