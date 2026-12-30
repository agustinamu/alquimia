#!/bin/sh
# Recorta la fuente Noto Color Emoji a los emojis de recetas.txt.
# Hay que ejecutarlo al añadir emojis nuevos; si no, esos salen con la fuente del sistema.
# Necesita uv (https://docs.astral.sh/uv/) y conexión.
set -eu
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl -fsSL -o "$tmp/noto.ttf" https://raw.githubusercontent.com/google/fonts/main/ofl/notocoloremoji/NotoColorEmoji-Regular.ttf
grep -vE '^(//|#|$)' recetas.txt | cut -d' ' -f1 | grep -v '\.' > "$tmp/emojis.txt"
uvx --from 'fonttools[woff]' pyftsubset "$tmp/noto.ttf" --text-file="$tmp/emojis.txt" \
  --drop-tables+=SVG --flavor=woff2 --output-file=iconos/emojis.woff2
ls -l iconos/emojis.woff2
