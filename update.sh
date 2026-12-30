#!/bin/sh
# Actualiza Brau meister con lo último de GitHub. Antes guarda una copia de tus datos en «copias».
# Si la versión nueva no arranca, vuelve a la que tenías.
#
#   ./update.sh                                   desde la carpeta de Brau meister
#   curl -fsSL …/update.sh | sh                   aunque tu versión no traiga este archivo
#   curl -fsSL …/update.sh | sh -s -- --carpeta RUTA   si no la instalaste en ~/brau-meister
set -eu
fallo() { echo "$*" >&2; exit 1; }
g() { GIT_TERMINAL_PROMPT=0 git "$@"; }
version() { g log -1 --format='%h, %cd: %s' --date=format:%d/%m/%Y "$1"; }
levantar() { $D compose up -d --build --wait --remove-orphans; }
es_brau() { [ -f "$1/docker-compose.yml" ] && [ -d "$1/engine" ] && [ -d "$1/web" ]; }
# La carpeta indicada, la de este archivo, la actual o la de siempre. La app se llamaba Brassia
donde() {
  if [ -n "$CARPETA" ]; then es_brau "$CARPETA" || fallo "En $CARPETA no está Brau meister."; return; fi
  case $0 in */update.sh | update.sh) CARPETA=$(cd "$(dirname "$0")" && pwd); if es_brau "$CARPETA"; then return; fi ;; esac
  for x in "$PWD" "$HOME/brau-meister" "$HOME/brassia"; do if es_brau "$x"; then CARPETA=$x; return; fi; done
  fallo "No encuentro Brau meister. Si la instalaste en otra carpeta, añade su ruta al final: … | sh -s -- --carpeta /ruta/de/la/carpeta"
}
arrancar() {
  if [ -f start.sh ]; then sh ./start.sh; return; fi
  # versiones sin start.sh
  docker info >/dev/null 2>&1 || { [ "$(uname -s)" = Linux ] && sudo docker info >/dev/null 2>&1 && D="sudo docker"; } || { echo "Docker no está en marcha. Ábrelo y repite." >&2; return 1; }
  $D compose up -d --wait
}
# Una instalación de cuando se llamaba Brassia sigue usando su base, con su nombre interno
antigua() {
  if ! grep -q '^COMPOSE_PROJECT_NAME=' .env && $D volume inspect brassia_datos >/dev/null 2>&1; then
    [ -z "$(tail -c1 .env)" ] || echo >> .env; printf 'COMPOSE_PROJECT_NAME=brassia\nDB_NAME=brassia\n' >> .env
  fi
}
# Todo va en una función: así, si la descarga cambia este archivo, no afecta a lo que ya está en marcha
principal() {
  CARPETA=''; D=docker
  while [ $# -gt 0 ]; do case $1 in
    --carpeta) [ $# -gt 1 ] || fallo "Falta la ruta después de --carpeta."; CARPETA=$2; shift 2 ;;
    *) fallo "Uso: update.sh [--carpeta RUTA]" ;;
  esac; done
  donde; cd "$CARPETA"; echo "Brau meister está en $CARPETA"
  PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:$HOME/.docker/bin:$HOME/.orbstack/bin:/Applications/Docker.app/Contents/Resources/bin"; export PATH
  [ -f .env ] || fallo "Brau meister no está instalada aquí. Ejecuta antes: sh instalar.sh"
  for x in git curl; do command -v $x >/dev/null 2>&1 || fallo "Falta $x. Ejecuta: sh instalar.sh"; done
  g rev-parse --git-dir >/dev/null 2>&1 && [ -e .git ] || fallo "Esta carpeta no se descargó con git, así que no sé actualizarla. Ejecuta: sh instalar.sh"
  [ "$(g rev-parse --abbrev-ref HEAD)" = main ] || fallo "Esta carpeta no está en la rama main. No toco nada."
  [ -z "$(g status --porcelain --untracked-files=no)" ] || { g status --short --untracked-files=no >&2; fallo "Has cambiado esos archivos y no están guardados en git. No toco nada."; }

  echo "Buscando novedades…"
  g fetch -q origin main || fallo "No puedo descargar de GitHub. Comprueba la conexión y repite."
  antes=$(g rev-parse HEAD); nuevo=$(g rev-parse FETCH_HEAD)
  if g merge-base --is-ancestor "$nuevo" "$antes"; then echo "Ya tienes el último código: $(version HEAD)"
  elif g merge-base --is-ancestor "$antes" "$nuevo"; then echo "Hay novedades:"; g --no-pager log --format='  - %s' "$antes..$nuevo"
  else fallo "Esta carpeta tiene cambios propios que no están en GitHub, y GitHub tiene otros. Júntalos antes con git."; fi

  arrancar || fallo "No sigo sin haber podido copiar tus datos."
  docker info >/dev/null 2>&1 || D="sudo docker"
  puerto=$(sed -n 's/^PORT=//p' .env); url="http://localhost:${puerto:-8080}"
  mkdir -p copias; chmod 700 copias; copia="copias/$(date +%Y-%m-%d-%H%M%S).json"
  curl -fsS --noproxy localhost "$url/api/exportar" -o "$copia.tmp" && [ -s "$copia.tmp" ] || { rm -f "$copia.tmp"; fallo "No he podido copiar tus datos. No sigo."; }
  mv "$copia.tmp" "$copia"; echo "Copia de tus datos: $copia"
  # se guardan las diez últimas
  ls -1t copias/*.json | tail -n +11 | while IFS= read -r x; do rm -f "$x"; done

  [ "$antes" = "$nuevo" ] || g merge-base --is-ancestor "$nuevo" "$antes" || g merge -q --ff-only "$nuevo"
  antigua
  echo "Preparando la versión nueva. Puede tardar unos minutos…"
  if levantar && curl -fsS --noproxy localhost "$url/api/health" >/dev/null; then echo; echo "Brau meister está al día: $(version HEAD)"; echo "Ábrela en $url"; exit 0; fi
  echo >&2; $D compose logs --tail 20 >&2 || true
  [ "$(g rev-parse HEAD)" != "$antes" ] || fallo "No ha arrancado. El detalle está arriba."
  echo "La versión nueva no ha arrancado. Vuelvo a la anterior…" >&2
  g reset -q --keep "$antes"; levantar || fallo "Tampoco arranca la anterior. Tus datos siguen guardados y tienes la copia en $copia."
  fallo "Sigues con la versión de antes, funcionando. El error está arriba."
}
principal "$@"; exit
