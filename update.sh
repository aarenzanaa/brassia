#!/bin/sh
# Actualiza Brau meister con lo último de GitHub. Antes guarda una copia de tus datos en «copias».
# Si la versión nueva no arranca, vuelve a la que tenías.
set -eu
fallo() { echo "$*" >&2; exit 1; }
g() { GIT_TERMINAL_PROMPT=0 git "$@"; }
version() { g log -1 --format='%h, %cd: %s' --date=format:%d/%m/%Y "$1"; }
levantar() { $D compose up -d --build --wait --remove-orphans; }
# Todo va en una función: así, si la descarga cambia este archivo, no afecta a lo que ya está en marcha
principal() {
  cd "$(dirname "$0")"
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

  sh ./start.sh || fallo "No sigo sin haber podido copiar tus datos."
  D=docker; docker info >/dev/null 2>&1 || D="sudo docker"
  puerto=$(sed -n 's/^PORT=//p' .env); url="http://localhost:${puerto:-8080}"
  mkdir -p copias; chmod 700 copias; copia="copias/$(date +%Y-%m-%d-%H%M%S).json"
  curl -fsS --noproxy localhost "$url/api/exportar" -o "$copia.tmp" && [ -s "$copia.tmp" ] || { rm -f "$copia.tmp"; fallo "No he podido copiar tus datos. No sigo."; }
  mv "$copia.tmp" "$copia"; echo "Copia de tus datos: $copia"
  # se guardan las diez últimas
  ls -1t copias/*.json | tail -n +11 | while IFS= read -r x; do rm -f "$x"; done

  [ "$antes" = "$nuevo" ] || g merge-base --is-ancestor "$nuevo" "$antes" || g merge -q --ff-only "$nuevo"
  echo "Preparando la versión nueva. Puede tardar unos minutos…"
  if levantar && curl -fsS --noproxy localhost "$url/api/health" >/dev/null; then echo; echo "Brau meister está al día: $(version HEAD)"; echo "Ábrela en $url"; exit 0; fi
  echo >&2; $D compose logs --tail 20 >&2 || true
  [ "$(g rev-parse HEAD)" != "$antes" ] || fallo "No ha arrancado. El detalle está arriba."
  echo "La versión nueva no ha arrancado. Vuelvo a la anterior…" >&2
  g reset -q --keep "$antes"; levantar || fallo "Tampoco arranca la anterior. Tus datos siguen guardados y tienes la copia en $copia."
  fallo "Sigues con la versión de antes, funcionando. El error está arriba."
}
principal "$@"; exit
