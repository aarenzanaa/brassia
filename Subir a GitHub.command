#!/bin/bash
# Sube los cambios de esta carpeta a GitHub con tu sesión de «gh». El repositorio es público: no metas datos personales.
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:$HOME/.homebrew/bin:$HOME/.local/bin"
REPO=aarenzanaa/brassia; URL="https://github.com/$REPO.git"
fin() { echo; echo "$1"; [ -n "$2" ] || read -r -p "Pulsa Intro para cerrar. "; exit "${2:-1}"; }
command -v gh >/dev/null || fin "Hace falta la herramienta de GitHub: brew install gh"
gh auth status -h github.com >/dev/null 2>&1 || gh auth login -h github.com -p https --web || fin "No hay sesión de GitHub."
g() { git -c credential.helper= -c 'credential.helper=!gh auth git-credential' "$@"; }
# Primera vez: recupera el historial que viene en «listo»
if [ ! -d .git ]; then git init -q -b main && git fetch -q listo/brassia.bundle main && git reset -q FETCH_HEAD || fin "No he podido preparar el historial."; fi
# Nunca subir la base de datos ni la contraseña
if git ls-files | grep -iE '\.mdb$|(^|/)\.env$|\.dump$'; then fin "Hay datos privados preparados para subir. No subo nada."; fi
if [ -n "$(git status --porcelain)" ]; then
  git status --short; read -r -p "¿Subo también estos cambios? [s/N] " r
  case $r in [sSyY]*) git add -A && git commit -qm "${1:-Cambios del $(date '+%d/%m/%Y %H:%M')}" || fin "No he podido guardar los cambios." ;; esac
fi
gh repo view "$REPO" >/dev/null 2>&1 || gh repo create "$REPO" --private --description "Cuaderno, almacén y simulador de cerveza en 3D" || fin "No he podido crear el repositorio."
git remote get-url origin >/dev/null 2>&1 || git remote add origin "$URL"
g push -u origin main || fin "GitHub no ha aceptado la subida."
fin "Subido: $(gh repo view "$REPO" --json url,visibility -q '.url + " (" + .visibility + ")"')" 0
