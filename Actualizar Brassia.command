#!/bin/bash
# Reconstruye los contenedores con el código de esta carpeta. No toca los datos.
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:$HOME/.homebrew/bin:$HOME/.docker/bin:$HOME/.orbstack/bin:/Applications/Docker.app/Contents/Resources/bin"
if docker compose up -d --build --wait; then echo "Brassia actualizada."; bash "./Abrir Brassia.command" todo; exit 0; fi
echo; echo "No se ha podido actualizar. El detalle está arriba."; read -r -p "Pulsa Intro para cerrar. "
