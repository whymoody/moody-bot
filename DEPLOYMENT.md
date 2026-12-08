# Despliegue con Docker Compose

Al actualizar desde la estructura anterior, respalda primero `moody-bot/auth/main` y `moody-bot/db/database.db` fuera del repositorio. La sesión de WhatsApp y la base SQLite son datos de ejecución y ya no se versionan. Antes de ejecutar la migración del paso 2, restaura temporalmente esos respaldos en `auth/main` y `db/database.db` en la raíz; ambas rutas están ignoradas por Git. Si la sesión no se conserva en el volumen, será necesario escanear un QR de nuevo.

1. Crea `.env` a partir de `.env.example` y agrega las claves que necesite el bot.
   No publiques `.env`; las claves de Rule34 y Remove.bg se leen de `RULE34_API_KEY`, `RULE34_USER_ID` y `REMOVEBG_API_KEY`. En Square Cloud, configura las rutas de cookies si tus archivos no están en `/storage/cookies/`: TikTok (`TIKTOK_COOKIES_PATH`), Instagram (`INSTAGRAM_COOKIES_PATH`) y Pinterest (`PINTEREST_COOKIES_PATH`).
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

La imagen Docker instala Python, FFmpeg, `yt-dlp`, `gallery-dl`, las demás dependencias de `requirements.txt` y el navegador de Scrapling durante la construcción. `start.sh` añade `/app/venv/bin` al `PATH` antes de iniciar Node.js, además de iniciar las dos APIs locales en `127.0.0.1` en los puertos `8008` y `8010`. Las cookies se leen de `/storage/cookies/tiktok-cookies.txt`, `/storage/cookies/instagram-cookies.txt` y `/storage/cookies/pinterest-cookies.txt` por defecto; puedes cambiar las rutas con variables de entorno. `npm ci` hace una instalación limpia usando `package-lock.json`; no borres ese lockfile mientras el `Dockerfile` lo requiera.

La configuración incluida declara `RUNTIME=docker`, pero la documentación de Square Cloud consultada no enumera `docker` como runtime admitido. Confirma el soporte de Docker con la plataforma antes de desplegar; mover los archivos a la raíz no resuelve esa incompatibilidad.
