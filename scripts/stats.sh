#!/usr/bin/env bash
# Baja las piezas de git-stats (https://git-stats-topaz.vercel.app) a stats/.
# Si el sitio falla o devuelve otra cosa, se queda la versión anterior.
set -euo pipefail
cd "$(dirname "$0")/.."
base='https://git-stats-topaz.vercel.app/ARIOT117'
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p stats
for mode in dark light; do
  suffix=$([ "$mode" = light ] && echo -light || true)
  for piece in section-stack marquee section-languages languages; do
    curl -fsS --retry 3 --max-time 60 -G "$base/$piece.svg" \
      --data-urlencode 'accent=6f8fe8' --data-urlencode "mode=$mode" --data-urlencode 'lang=en' \
      --data-urlencode 'sections=Stack, Languages' \
      --data-urlencode 'stack=typescript | react | python | node.js | unity | csharp | postgresql | sqlite | supabase | linux | ollama | git' \
      -o "$tmp/$piece$suffix.svg"
    grep -q '<svg' "$tmp/$piece$suffix.svg" && grep -q '</svg>' "$tmp/$piece$suffix.svg"
  done
done
mv "$tmp"/*.svg stats/
