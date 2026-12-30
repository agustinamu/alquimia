#!/bin/sh
# Recorta las fuentes a lo que usa el juego, para que pesen poco:
#   emojis.woff2   Noto Color Emoji, solo los emojis de recetas.txt
#   titulos.woff2  Marcellus, solo los caracteres del español
# Hay que ejecutarlo al añadir emojis nuevos; si no, esos salen con la fuente del sistema.
# Necesita uv (https://docs.astral.sh/uv/) y conexión.
set -eu
cd "$(dirname "$0")/../web"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
origen=https://raw.githubusercontent.com/google/fonts/main/ofl
curl -fsSL -o "$tmp/noto.ttf" $origen/notocoloremoji/NotoColorEmoji-Regular.ttf
curl -fsSL -o "$tmp/marcellus.ttf" $origen/marcellus/Marcellus-Regular.ttf
grep -vE '^(//|#|$)' datos/recetas.txt | cut -d' ' -f1 | grep -v '\.' > "$tmp/emojis.txt"
recortar() { uvx -q --from 'fonttools[woff]' pyftsubset "$@" --flavor=woff2; }
recortar "$tmp/noto.ttf" --text-file="$tmp/emojis.txt" --drop-tables+=SVG --output-file=fuentes/emojis.woff2
recortar "$tmp/marcellus.ttf" --unicodes=20-7E,A0-FF,2013,2014,2018-201D,2026 --output-file=fuentes/titulos.woff2
ls -l fuentes/*.woff2
