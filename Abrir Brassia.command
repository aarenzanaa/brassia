#!/bin/bash
# Arranca Brassia y la abre en el navegador. Usa Docker; si no hay, una base de datos incorporada.
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:$HOME/.homebrew/bin:$HOME/.docker/bin:$HOME/.orbstack/bin:/Applications/Docker.app/Contents/Resources/bin"
[ -f .env ] || (umask 077; printf 'DB_PASSWORD=%s\nPORT=8080\nBIND=127.0.0.1\n' "$(LC_ALL=C tr -dc 'a-f0-9' < /dev/urandom | head -c 48)" > .env)
PORT=$(sed -n 's/^PORT=//p' .env); PORT=${PORT:-8080}; URL="http://localhost:$PORT"
abrir() { if command -v open >/dev/null; then open "$URL"; else echo "Abre $URL"; fi; }
vivo() { curl -fs -m 3 "$URL/api/health" 2>/dev/null | grep -q '"ok":true'; }
if vivo; then echo "Brassia ya estaba en marcha."; abrir; exit 0; fi

MODO=$(cat .modo 2>/dev/null)
fallo() { echo; echo "$1"; [ "$2" = "todo" ] || read -r -p "Pulsa Intro para cerrar. "; exit 1; }
if [ "$MODO" = "docker" ] && ! command -v docker >/dev/null; then
  [ -d /Applications/Docker.app ] && open -a Docker
  fallo "No encuentro el comando docker. Termina de abrir Docker Desktop y repite el doble clic." "$1"
fi
if [ "$MODO" != "incorporada" ] && command -v docker >/dev/null; then
  if ! docker info >/dev/null 2>&1; then
    echo "Arrancando Docker…"
    for app in OrbStack Docker; do [ -d "/Applications/$app.app" ] && open -a "$app" && break; done
    for _ in $(seq 120); do docker info >/dev/null 2>&1 && break; sleep 2; done
  fi
  if docker info >/dev/null 2>&1; then
    echo "Preparando Brassia. La primera vez tarda unos minutos."
    if docker compose up -d --build --wait; then echo docker > .modo; echo "Lista en $URL"; abrir; exit 0; fi
    echo; echo "Docker ha fallado. El detalle está arriba."
  fi
  if [ "$MODO" = "docker" ]; then
    fallo "No he podido arrancar Brassia en Docker. Comprueba que Docker Desktop está abierto y repite el doble clic." "$1"
  fi
fi

NODE=""
for n in "$(command -v node)" $(ls -d "$HOME"/.nvm/versions/node/*/bin/node 2>/dev/null | sort -Vr); do
  [ -x "$n" ] && [ "$("$n" -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)" -ge 20 ] && NODE="$n" && break
done
if [ -z "$NODE" ]; then
  echo "Hace falta Docker Desktop u OrbStack en marcha, o Node 20 o posterior."; read -r -p "Pulsa Intro para cerrar. "; exit 1
fi
echo incorporada > .modo
echo "Arrancando con la base de datos incorporada. Deja esta ventana abierta mientras uses Brassia."
( for _ in $(seq 60); do vivo && abrir && break; sleep 1; done ) &
HOST=127.0.0.1 PORT="$PORT" DATA_DIR=./base-de-datos SEED_DIR=./datos WEB_DIR="$PWD/listo/web" "$NODE" listo/server.cjs
read -r -p "Brassia se ha detenido. Pulsa Intro para cerrar. "
