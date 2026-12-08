#!/usr/bin/env bash
set -Eeuo pipefail

cd "$(dirname "$0")"

PYTHON=/app/venv/bin/python
if [ ! -x "$PYTHON" ]; then
    echo "No se encontró el Python del contenedor en $PYTHON." >&2
    exit 1
fi

export PATH="/app/venv/bin:$PATH"

if ! command -v node >/dev/null 2>&1; then
    echo "Node.js es necesario para iniciar el bot." >&2
    exit 1
fi

children=()
cleanup() {
    local pid
    for pid in "${children[@]}"; do
        kill "$pid" 2>/dev/null || true
    done
    wait 2>/dev/null || true
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

echo "Iniciando TikTok API en el puerto 8008..."
"$PYTHON" -m uvicorn tiktok_scraper_api:app --host 127.0.0.1 --port 8008 &
children+=("$!")

echo "Iniciando Roblox API en el puerto 8010..."
"$PYTHON" -m uvicorn roblox_scraper_api:app --host 127.0.0.1 --port 8010 &
children+=("$!")

echo "Iniciando bot de Node.js..."
node . &
children+=("$!")

set +e
wait -n "${children[@]}"
status=$?
set -e
exit "$status"
