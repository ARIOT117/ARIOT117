#!/usr/bin/env bash
# Baja las piezas de git-stats (https://git-stats-topaz.vercel.app) a stats/.
# Cada pieza se guarda por separado: si el sitio falla o devuelve otra cosa, esa se queda
# con la versión anterior (dark y light juntas) y el script termina con error.
# piezas.py separa las capas y suma a Lin (de Christian Estrada) al desfile.
# drips, bombs y sprayline aún no están en el sitio: se dibujan con git-stats (MIT, Copyright (c) 2026
# CodeByNas, github.com/christianestrada1102/git-stats) fijado a un commit, más scripts/grafiti/.
# Necesitan node >= 20 y GITHUB_TOKEN.
set -euo pipefail
cd "$(dirname "$0")/.."
base='https://git-stats-topaz.vercel.app/ARIOT117'
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p stats
valido() { grep -qs '<svg' "$1" && grep -qs '</svg>' "$1"; }
# mueve dark y light juntas
guardar() { mv "$tmp/$1.svg" "$tmp/$1-light.svg" stats/; }
# baja dark y light de una pieza
bajar() {
  local piece=$1 mode suffix out
  for mode in dark light; do
    suffix=$([ "$mode" = light ] && echo -light || true)
    out=$tmp/$piece$suffix.svg
    curl -fsS --retry 3 --max-time 60 -G "$base/$piece.svg" \
      --data-urlencode 'accent=6f8fe8' --data-urlencode "mode=$mode" --data-urlencode 'lang=en' \
      --data-urlencode 'sections=Stack, Activity, Languages' \
      --data-urlencode 'stack=Code: typescript, rust, python, csharp | Build: react, node.js, unity, linux | Data & AI: postgresql, sqlite, supabase, ollama' \
      --data-urlencode 'agents=claude, codex' \
      -o "$out" &&
      valido "$out" || return 1
    case $piece in layers | parade) python3 scripts/piezas.py "$piece" "$out" || return 1 ;; esac
  done
  guardar "$piece"
}
# deja drips, bombs y sprayline en $tmp
dibujar() {
  [ -n "${GITHUB_TOKEN:-}" ] || { echo 'error: falta GITHUB_TOKEN' >&2; return 1; }
  git init -q "$tmp/gs" &&
    git -C "$tmp/gs" fetch -q --depth 1 https://github.com/christianestrada1102/git-stats 8e123271473e69597844c7c89c07e5a2bc1fadf5 &&
    git -C "$tmp/gs" checkout -q FETCH_HEAD &&
    cp scripts/grafiti/streetpaint.mjs "$tmp/gs/src/packs/" &&
    git -C "$tmp/gs" apply "$PWD/scripts/grafiti/git-stats.patch" &&
    GIT_STATS_USER=ARIOT117 GIT_STATS_ACCENT='#6f8fe8' GIT_STATS_FRAME=no GIT_STATS_LANG=en \
      GIT_STATS_TEMPLATES=drips,bombs,sprayline GIT_STATS_OUTPUT="$tmp" node "$tmp/gs/src/index.mjs"
}
fallos=()
for piece in section-stack layers section-activity section-languages parade; do
  bajar "$piece" || fallos+=("$piece")
done
dibujar || true # si falla, faltan los SVG y se anota abajo
for piece in drips bombs sprayline; do
  { valido "$tmp/$piece.svg" && valido "$tmp/$piece-light.svg" && guardar "$piece"; } || fallos+=("$piece")
done
[ ${#fallos[@]} -eq 0 ] || { echo "error: se quedó la versión anterior de ${fallos[*]}" >&2; exit 1; }
