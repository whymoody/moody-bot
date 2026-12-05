const path = require("path");
const updateFromMain = require("../../../utils/updateFromMain");

module.exports = {
  tags: ["owner"],
  help: ["updt"],
  cmd: ["updt"],
  owner: true,
  exec: async (m, client) => {
    await m.reply("*Buscando actualizaciones*");

    try {
      const result = await updateFromMain(path.resolve(__dirname, "../../.."));
      if (!result.updated) {
        return m.reply("✅ *El bot ya tiene los archivos actuales de main.*");
      }

      await m.reply(
        `✅ *Se reemplazaron ${result.fileCount} archivos de main. Los archivos locales que no están en main se conservaron.*\n\n♻️ *Reiniciando el bot para aplicar cambios...*`,
      );
      setTimeout(() => {
        process.exit(1);
      }, 3000);
    } catch (error) {
      console.error("[UPDATE ERROR]", error.message);
      await m.reply(`❌ Error al actualizar:\n_${error.message}_`);
    }
  },
};