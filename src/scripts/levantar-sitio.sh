#!/usr/bin/env bash
# REQ-12236 y REQ-12239: levanta el Worker ya construido en el runner (sin subir versión) y deja la URL en GITHUB_OUTPUT.
set -uo pipefail
npx tsx src/scripts/version-humo.ts ci || exit 1
nohup npx wrangler dev -c wrangler.ci.jsonc --port 8787 > wrangler-dev.log 2>&1 &
for i in $(seq 1 60); do
  c=$(curl -s -o /dev/null -w "%{http_code}" --max-time 60 http://localhost:8787/ || true)
  [ "$c" = "200" ] && { echo "url=http://localhost:8787" >> "$GITHUB_OUTPUT"; exit 0; }
  sleep 5
done
echo "::error::El sitio no levantó (último código $c)."; tail -60 wrangler-dev.log; exit 1
