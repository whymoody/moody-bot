const { groupManage } = require('../../../db');

module.exports = {
  cmd: ['setleave'],
  help: ['setleave'],
  args: ['msg', 'on', 'off'],
  tags: ['group'],
  group: true,
  botAdmin: false,
  admin: true,
  exec: async (m, Moody, { prefix, cmd, args }) => {
    try {
      let json = await groupManage.get(m.chat)
      if (!json.id) {
        const metadata = await Moody.groupMetadata(m.chat)
        await groupManage.add(m.chat, metadata.subject)
        json = await groupManage.get(m.chat)
      }
      if (args[0] == 'on') {
        if (json.leave_status)
          return m.reply('*La despedida ha sido activado anteriormente.*')
        await groupManage.update(m.chat, { leave_status: 1 })
        m.reply(
          '*La despedida ha sido activada con el mensaje ∙* \n' + json.leave_text
        )
      } else if (args[0] == 'off') {
        if (!json.leave_status)
          return m.reply('*La despedida ha sido desactivado anteriormente.*')
        await groupManage.update(m.chat, { leave_status: 0 })
        m.reply('*Despedida desactivado exitosamente.*')
      } else if (args[0] == 'msg') {
        const q = args.slice(1).join(' ')
        if (!q)
          return m.reply(
            `*Ingresa el nuevo mensaje para la despedida de este grupo.*\n*Ejemplo ∙* ${
              prefix + cmd
            } *Adios ∙* @user\n*Grupo ∙* {title}`
          )
        await groupManage.update(m.chat, { leave_text: q })
        m.reply(
          'Se ha cambiado el mensaje para la despedida de este grupo ∙*\n' + q
        )
      } else {
        m.reply(`*Ejemplo ∙*\n
*${prefix + cmd} ∙* < Msg / On / Off >
*msg ∙* Cambiar el mensaje de despedida
*on ∙* Activar
*off ∙* Desactivar

*Formato ∙*
*@user ∙* Mensaje para mencionar al usuario.
*{title} ∙* Mensaje con el nombre del grupo.
*{foto} ∙* Foto del nuevo miembro`)
      }
    } catch (error) {
      m.reply(new Error(error).message);
      console.log(error)
    }
  }
}
