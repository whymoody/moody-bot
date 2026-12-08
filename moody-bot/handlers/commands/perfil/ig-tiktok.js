const { Users } = require("../../../db");
const schema = require("../../../db/schema");
const { findRegisteredUser } = require("../../../utils/userLookup");
const {
  PLATFORM_ALIASES,
  PLATFORM_LABELS,
  formatSocialLines,
  isValidUsername,
  normalizeUsername,
  parseSocialProfiles,
} = require("../../../utils/socialProfiles");

function getPlatform(platformKey) {
  return Object.prototype.hasOwnProperty.call(PLATFORM_ALIASES, platformKey)
    ? PLATFORM_ALIASES[platformKey]
    : null;
}

module.exports = {
  tags: ["perfil"],
  cmd: ["social", "setsocial", "addsocial", "ig-tiktok", "igtiktok"],
  help: ["social"],
  desc: "Añade y administra tus redes sociales del perfil.",
  args: ["<plataforma> <usuario> [plataforma usuario ...] | list | remove <plataforma>"],
  exec: async (m, sock, { args = [], prefix = ".", cmd = "social" } = {}) => {
    const commandName = `${prefix}${cmd}`;

    try {
      await schema.ready();
      const target = await findRegisteredUser(m.sender, sock);
      if (!target?.user) {
        return m.reply("Primero debes registrarte en el bot.");
      }

      const commandArgs = Array.isArray(args)
        ? args.map((value) => String(value || "").trim())
        : [];
      const socials = parseSocialProfiles(target.user.socials);

      if (!commandArgs.length) {
        return m.reply(
          [
            "*AÑADIR REDES SOCIALES*",
            "",
            `Uso: *${commandName} <plataforma> <usuario>*`,
            "Puedes añadir varias redes en un solo comando.",
            "",
            `Ejemplo: *${commandName} ig vz_moody tt soy_moody*`,
            "",
            "*Plataformas:*",
            "ig — ig",
            "• tt — TikTok",
            "• fb — Facebook",
            "• yt — YouTube",
            "• tw / x — Twitter/X",
            "• gh — GitHub",
            "• th — Threads",
            "• sc — Snapchat",
            "",
            `• *${commandName} list* — ver tus redes`,
            `• *${commandName} remove <plataforma>* — eliminar una`,
          ].join("\n"),
        );
      }

      const action = commandArgs[0].toLowerCase();
      if (["list", "lista", "ver"].includes(action)) {
        const lines = formatSocialLines(socials);
        if (!lines.length) {
          return m.reply(
            `No tienes redes sociales configuradas.\nUsa *${commandName}* para ver la ayuda.`,
          );
        }
        return m.reply(
          `*📱 TUS REDES SOCIALES*\n\n${lines.join("\n")}\n\nVer perfil completo con *${prefix}perfil*.`,
        );
      }

      if (["remove", "delete", "del", "borrar", "rm"].includes(action)) {
        const platformKey = commandArgs[1]?.toLowerCase();
        if (!platformKey) {
          return m.reply(
            `Uso: *${commandName} remove <plataforma>*\nEjemplo: *${commandName} remove tt*`,
          );
        }

        const platform = getPlatform(platformKey);
        if (!platform) {
          return m.reply(
            `Plataforma desconocida: *${platformKey}*. Usa *${commandName}* para ver las opciones.`,
          );
        }
        if (!socials[platform]) {
          return m.reply(`No tienes *${PLATFORM_LABELS[platform]}* guardado.`);
        }

        delete socials[platform];
        await Users.update(target.jid, { socials: JSON.stringify(socials) });
        return m.reply(`✓ *${PLATFORM_LABELS[platform]}* eliminado de tu perfil.`);
      }

      if (commandArgs.length % 2 !== 0) {
        return m.reply(
          `❌ Debes escribir pares *plataforma usuario*.\nEjemplo: *${commandName} ig vz_moody tt soy_moody*`,
        );
      }

      const added = [];
      const errors = [];
      for (let index = 0; index < commandArgs.length; index += 2) {
        const platformKey = commandArgs[index].toLowerCase();
        const rawUsername = commandArgs[index + 1];
        const platform = getPlatform(platformKey);

        if (!platform) {
          errors.push(`• ${platformKey} → _plataforma desconocida_`);
          continue;
        }

        const username = normalizeUsername(platform, rawUsername);
        if (!isValidUsername(username)) {
          errors.push(`• ${platformKey} → _usuario o enlace inválido_`);
          continue;
        }

        socials[platform] = username;
        added.push(`◦ *${PLATFORM_LABELS[platform]}:* ${username}`);
      }

      if (!added.length) {
        return m.reply(`No se pudo añadir ninguna red.\n\n${errors.join("\n")}`);
      }

      await Users.update(target.jid, { socials: JSON.stringify(socials) });
      const lines = ["✓ *Redes sociales agregadas con éxito*", "", ...added];
      if (errors.length) {
        lines.push("", "*⚠ No se pudieron añadir:*", ...errors);
      }
      lines.push("", `Ver tu perfil con *${prefix}perfil*.`);

      return m.reply(lines.join("\n"));
    } catch (error) {
      console.error("[SOCIAL PROFILE ERROR]", error);
      return m.reply("Ocurrió un error al guardar o consultar tus redes sociales.");
    }
  },
};