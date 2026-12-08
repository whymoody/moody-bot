const path = require("path");
const updateFromMain = require("../../../utils/updateFromMain");

module.exports = {
  tags: ["owner"],
  help: ["update"],
  cmd: ["update"],
  owner: true,
  exec: async (m, client, { body, msg, args }) => {
    try {
      const result = await updateFromMain(path.resolve(__dirname, "../../.."));
      if (!result.updated) {
        return m.reply("✅ El bot ya tiene los archivos actuales de main.");
      }

      await m.reply(
        `✅ Se reemplazaron ${result.fileCount} archivos de main. Los archivos locales que no están en main se conservaron.`,
      );
    } catch (error) {
      console.error("[UPDATE ERROR]", error.message);
      await m.reply(`❌ Error al actualizar:\n_${error.message}_`);
    }
  },
};
