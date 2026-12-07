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

Los comandos de migración anteriores usan los volúmenes `moody-whatsapp-auth` y `moody-sqlite-data`; no sobrescriben los datos que ya existan en ellos.

## Square Cloud

Square Cloud usa `RUNTIME=docker` y construye la imagen desde el `Dockerfile`. Python, FFmpeg, las dependencias de `requirements.txt` y el navegador de Scrapling se instalan durante la construcción. `start.sh` solo inicia las dos APIs locales y el bot Node.js; las APIs escuchan en `127.0.0.1` en los puertos `8008` y `8010`.
