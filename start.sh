#!/bin/sh
# Arranca Brassia. La primera vez usa instalar.sh, que lo prepara todo.
set -eu
cd "$(dirname "$0")"
PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:$HOME/.docker/bin:$HOME/.orbstack/bin:/Applications/Docker.app/Contents/Resources/bin"; export PATH
fallo() { echo "$*" >&2; exit 1; }
[ -f .env ] || fallo "Falta la configuración. Ejecuta antes: sh instalar.sh"
command -v docker >/dev/null 2>&1 || fallo "Falta Docker. Ejecuta: sh instalar.sh"
D=docker; vivo() { $D info >/dev/null 2>&1; }
if ! vivo; then
  echo "Arrancando Docker…"
  if [ "$(uname -s)" = Darwin ]; then for a in OrbStack Docker; do if [ -d "/Applications/$a.app" ]; then open -g -a "$a"; break; fi; done
  elif [ "$(id -u)" != 0 ] && command -v sudo >/dev/null 2>&1; then D="sudo docker"; fi
  if ! vivo && [ "$(uname -s)" = Linux ]; then
    S=''; [ "$(id -u)" = 0 ] || S=sudo
    if [ -d /run/systemd/system ]; then $S systemctl start docker || true; elif command -v rc-service >/dev/null 2>&1; then $S rc-service docker start || true; else $S service docker start || true; fi
  fi
  n=0; until vivo; do n=$((n + 1)); [ $n -lt 90 ] || fallo "Docker no arranca. Ábrelo y repite."; sleep 2; done
fi
$D compose up -d --wait || { $D compose logs --tail 30; fallo "Brassia no ha arrancado. El detalle está arriba."; }
P=$(sed -n 's/^PORT=//p' .env); echo "Brassia está en marcha: http://localhost:${P:-8080}"
