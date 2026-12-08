# Despliegue con Docker Compose

Al actualizar desde la estructura anterior, respalda primero `moody-bot/auth/main` y `moody-bot/db/database.db` fuera del repositorio. La sesión de WhatsApp y la base SQLite son datos de ejecución y ya no se versionan. Antes de ejecutar la migración del paso 2, restaura temporalmente esos respaldos en `auth/main` y `db/database.db` en la raíz; ambas rutas están ignoradas por Git. Si la sesión no se conserva en el volumen, será necesario escanear un QR de nuevo.

1. Crea `.env` a partir de `.env.example` y agrega las claves que necesite el bot.
   No publiques `.env`; las claves de Rule34 y Remove.bg se leen de `RULE34_API_KEY`, `RULE34_USER_ID` y `REMOVEBG_API_KEY`. Las variables `TIKTOK_COOKIES_PATH` y `PINTEREST_COOKIES_PATH` aceptan rutas relativas a la carpeta de la aplicación o rutas absolutas.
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

### Cookies de YouTube

Para `.ytdl`, se actualizó `@distube/ytdl-core` a la versión 5, que requiere Node.js 22.22.2+ en la rama 22, 24.15.0+ en la rama 24 o 26+ (la imagen Docker usa Node 22). Puedes guardar las cookies en `/storage/youtube-cookies.json`: se aceptan arreglos JSON directos o envueltos en la propiedad `cookies` (como CookieMate), y se convierten al formato Netscape que usa la librería; también se aceptan exportaciones Netscape o un encabezado Cookie. La sesión debe incluir `SAPISID` o `__Secure-3PAPISID`. Cambia la ruta con `YOUTUBE_COOKIES_PATH`. Si falta el archivo, el comando intenta sin autenticación; reinicia el bot después de reemplazar cookies ya cargadas. En Docker Compose, el volumen `moody-youtube-storage` conserva `/storage` entre reinicios. Usa una cuenta dedicada y nunca publiques el archivo: las cookies permiten acceder a la cuenta y pueden caducar; revócalas si se exponen. Las cookies pueden ayudar con el bloqueo, pero YouTube aún puede rechazar solicitudes desde IPs de centros de datos.

El comando `.yts` usa el paquete Node.js `yt-search` y no depende de `yt-dlp`. Instagram usa `instagram-url-direct` para publicaciones públicas y acepta cookies Netscape o una línea con `sessionid` y `csrftoken`; configura `INSTAGRAM_COOKIES_PATH` (por defecto `storage/cookies/instagram-cookies.txt`). Como alternativa puedes definir `HIKERAPI_API_KEY` o `APIFY_TOKEN` en variables privadas. Si defines `APIFY_TOKEN`, el bot usa `memo23/instagram-video-downloader` para Instagram y `parsebird/tiktok-video-downloader` para TikTok. El actor de TikTok devuelve `downloadUrl`, pero es un archivo re-alojado en el almacenamiento seleccionado (Apify por defecto), no un enlace directo al CDN de TikTok; su disponibilidad depende de la retención de ese almacenamiento. Cobra por descarga exitosa y puede cobrar cargos de ejecución; revisa su precio actual antes de usarlo. Instagram descarga de inmediato los enlaces CDN originales; no se reenvían cookies a Apify. HTTP 402 de Apify indica que debes revisar saldo/cuota; no se intenta otro proveedor automáticamente. Si no está definido `APIFY_TOKEN`, `HIKERAPI_API_KEY` usa HikerAPI para Instagram; cuando esta responda HTTP 402, el bot avisa e intenta el extractor local. HikerAPI anuncia 100 solicitudes gratuitas y puede cobrar después. Los actores de Apify no garantizan acceso a publicaciones privadas; el token de Apify y la clave de HikerAPI son credenciales y nunca deben publicarse. Mantén las cookies locales en almacenamiento privado persistente y nunca las subas a Git. TikTok sin `APIFY_TOKEN`, `.play`, Pinterest, Twitter y algunos otros comandos todavía pueden invocar `yt-dlp` o `gallery-dl`; la imagen Docker instala Python, FFmpeg, esos programas, las demás dependencias de `requirements.txt` y el navegador de Scrapling durante la construcción. `start.sh` añade `/app/venv/bin` al `PATH` antes de iniciar Node.js, además de iniciar las dos APIs locales en `127.0.0.1` en los puertos `8008` y `8010`. Las cookies de TikTok y Pinterest también se buscan dentro de `storage/cookies/` en la carpeta de la aplicación; asegúrate de que Square Cloud conserve esa carpeta entre reinicios. `npm ci` hace una instalación limpia usando `package-lock.json`; no borres ese lockfile mientras el `Dockerfile` lo requiera.

La configuración incluida declara `RUNTIME=docker`, pero la documentación de Square Cloud consultada no enumera `docker` como runtime admitido. Confirma el soporte de Docker con la plataforma antes de desplegar; mover los archivos a la raíz no resuelve esa incompatibilidad.
