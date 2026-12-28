#!/bin/bash
# Abre una conversación de Claude Code dentro del proyecto
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:$HOME/.local/bin:/usr/local/bin:/opt/homebrew/bin:$HOME/.homebrew/bin:$HOME/.claude/local"
for d in "$HOME"/.nvm/versions/node/*/bin; do [ -d "$d" ] && PATH="$PATH:$d"; done
command -v claude >/dev/null || { echo "No encuentro Claude Code. Instálalo y vuelve a abrir este archivo."; read -r -p "Pulsa Intro para cerrar. "; exit 1; }
exec claude "Lee CLAUDE.md y README.md, comprueba que Brassia responde en http://localhost:8095 y resúmeme en qué estado está el proyecto antes de cambiar nada."
