#!/bin/sh
# Para Brau meister. Los datos se conservan; vuelve a arrancarla con start.sh.
set -eu
cd "$(dirname "$0")"
PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:$HOME/.docker/bin:$HOME/.orbstack/bin:/Applications/Docker.app/Contents/Resources/bin"; export PATH
D=docker
if ! docker info >/dev/null 2>&1; then
  if [ "$(uname -s)" = Linux ] && [ "$(id -u)" != 0 ] && sudo docker info >/dev/null 2>&1; then D="sudo docker"; else echo "Docker no está en marcha, así que Brau meister ya está parada."; exit 0; fi
fi
$D compose stop && echo "Brau meister parada. Tus datos siguen guardados."
