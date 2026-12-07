# Despliegue con Docker Compose

1. Crea `.env` a partir de `.env.example` y agrega las claves que necesite el bot.
2. Si ya tienes una sesión o una base de datos, detén el bot y copia los datos antes del primer arranque. Estos comandos conservan lo que ya exista en los volúmenes:

   ```sh
   docker compose run --rm --no-deps -v "$PWD/auth/main:/legacy-auth:ro" --entrypoint sh moody -c 'cp -an /legacy-auth/. /app/auth/main/'
   docker compose run --rm --no-deps -v "$PWD/db:/legacy-db:ro" --entrypoint sh moody -c 'if [ -f /legacy-db/database.db ] && [ ! -f /data/database.db ]; then cp /legacy-db/database.db /data/database.db; fi'
   ```

   Para una instalación nueva, puedes omitir este paso.
3. Inicia el bot:

   ```sh
   docker compose up -d --build
   ```

Compose conserva las credenciales de WhatsApp en el volumen `moody-whatsapp-auth` montado en `/app/auth/main` y SQLite en `moody-sqlite-data`, usando `/data/database.db`. `DB_PATH` hace que todos los módulos SQLite usen ese mismo archivo.

Para conservar los volúmenes al detener el servicio, usa `docker compose down`. No uses `docker compose down -v` si quieres conservar la sesión y la base de datos.

Si necesitas migrar datos existentes, copia `auth/main` al volumen `whatsapp-auth` y `db/database.db` al volumen `sqlite-data` antes del primer arranque; evita sobrescribir un volumen que ya tenga datos.
