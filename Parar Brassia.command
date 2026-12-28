#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:$HOME/.homebrew/bin:$HOME/.docker/bin:$HOME/.orbstack/bin:/Applications/Docker.app/Contents/Resources/bin"
if [ "$(cat .modo 2>/dev/null)" = "docker" ]; then docker compose stop && echo "Brassia parada. Tus datos siguen guardados."
else echo "Cierra la ventana en la que se abrió Brassia, o pulsa Ctrl+C en ella."; fi
read -r -p "Pulsa Intro para cerrar. "
