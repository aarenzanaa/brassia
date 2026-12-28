#!/bin/bash
# Reconstruye los contenedores con el código de esta carpeta. No toca los datos.
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:$HOME/.homebrew/bin:$HOME/.docker/bin:$HOME/.orbstack/bin:/Applications/Docker.app/Contents/Resources/bin"
if docker compose up -d --build --wait; then echo "Brassia actualizada."; bash "./Abrir Brassia.command" todo
  docker compose ps web --format '{{.Status}} {{.Ports}}'
  PORT=$(sed -n 's/^PORT=//p' .env)
  if grep -q '^BIND=0.0.0.0' .env; then for i in en0 en1 en2 en3 en4 en5 en6 en7 en8; do ip=$(ipconfig getifaddr "$i" 2>/dev/null) && echo "Desde otros equipos: http://$ip:${PORT:-8080}  responde: $(curl -s -m 4 -o /dev/null -w '%{http_code}' "http://$ip:${PORT:-8080}/api/health")"; done; fi
  exit 0; fi
echo; echo "No se ha podido actualizar. El detalle está arriba."; read -r -p "Pulsa Intro para cerrar. "
