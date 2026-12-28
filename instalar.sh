#!/bin/sh
# Instala Brau meister en un equipo nuevo: Linux o macOS, ARM o Intel/AMD de 64 bits.
# Pone lo que falte (curl, git y Docker), descarga el código, lo construye y lo deja en marcha.
# Se puede repetir: actualiza el código y no toca los datos ni la configuración.
#
#   sh instalar.sh                     pregunta lo necesario
#   sh instalar.sh --si --red          sin preguntas y visible en la red local
#   sh instalar.sh --datos copia.mdb   además carga tu base de datos de Access
set -eu

REPO=${BRAU_REPO:-aarenzanaa/brau-meister}
GIT_URL=${BRAU_GIT_URL:-https://github.com/$REPO.git}
CARPETA=''; PUERTO=''; BIND=''; MDB=''; SI=0
TMP=''; D=docker; SUDO=''; SO=''; ARQ=''; GH=''; PASO=0

paso() { PASO=$((PASO + 1)); printf '\n\033[1m%s. %s\033[0m\n' "$PASO" "$*"; }
info() { printf '   %s\n' "$*"; }
fallo() { printf '\n\033[31mNo he podido terminar:\033[0m %s\n' "$*" >&2; exit 1; }
hay() { command -v "$1" >/dev/null 2>&1; }
limpiar() { [ -z "$TMP" ] || rm -rf "$TMP"; }
ayuda() {
  cat <<'A'
Uso: sh instalar.sh [opciones]
  --puerto N       puerto de la web (por defecto 8080)
  --red            accesible desde otros equipos de tu red (sin contraseña)
  --solo-local     accesible solo desde este equipo
  --carpeta RUTA   dónde instalarla (por defecto ~/brau-meister)
  --datos ARCHIVO  base .mdb de Access que se carga en el primer arranque
  --si             no preguntar nada y aceptar la licencia de Docker Desktop en macOS
  --ayuda          esta ayuda
Si el repositorio es privado y no hay sesión de GitHub, te dará un código para autorizarlo desde cualquier navegador.
También sirve la variable GH_TOKEN.
A
}
# Las preguntas van al terminal, para que funcione también con «curl … | sh»
pregunta() {
  [ "$SI" = 1 ] && return 0
  if ! (: < /dev/tty) 2>/dev/null; then return 1; fi
  printf '   %s [s/N] ' "$1" > /dev/tty; read -r r < /dev/tty || return 1
  case $r in [sSyY]*) return 0 ;; *) return 1 ;; esac
}
baja() { curl -fsSL --retry 3 --connect-timeout 20 -o "$2" "$1"; }
sha() { if hay sha256sum; then sha256sum "$1"; else shasum -a 256 "$1"; fi | cut -d' ' -f1; }
ultima() { curl -fsSIL --connect-timeout 20 -o /dev/null -w '%{url_effective}' "https://github.com/$1/releases/latest" | sed 's#.*/##'; }

sistema() {
  case $(uname -s) in Linux) SO=linux ;; Darwin) SO=mac ;; *) fallo "este instalador es para Linux y macOS. En Windows, úsalo dentro de WSL 2." ;; esac
  case $(uname -m) in x86_64 | amd64) ARQ=amd64 ;; arm64 | aarch64) ARQ=arm64 ;; *) fallo "el procesador $(uname -m) no es de 64 bits. En una Raspberry Pi 3, 4 o 5, instala la versión de 64 bits del sistema." ;; esac
  # Un proceso Intel traducido en un Mac con chip de Apple dice x86_64
  if [ "$SO" = mac ] && [ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" = 1 ]; then ARQ=arm64; fi
  if [ "$SO" = linux ] && hay getconf && [ "$(getconf LONG_BIT 2>/dev/null || echo 64)" != 64 ]; then fallo "el sistema instalado es de 32 bits. Hace falta uno de 64."; fi
  if [ "$SO" = mac ]; then
    [ "$(id -u)" != 0 ] || fallo "en macOS ejecútalo con tu usuario, sin sudo. Ya pedirá la contraseña si hace falta."
    PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:$HOME/.docker/bin:$HOME/.orbstack/bin:/Applications/Docker.app/Contents/Resources/bin"; NOMBRE="macOS $(sw_vers -productVersion)"; SUDO=sudo
  else
    ID=linux; ID_LIKE=''; PRETTY_NAME=Linux; VERSION_CODENAME=''; UBUNTU_CODENAME=''; DEBIAN_CODENAME=''
    # shellcheck disable=SC1091
    [ ! -r /etc/os-release ] || . /etc/os-release
    NOMBRE=$PRETTY_NAME; PATH="$PATH:/usr/sbin:/sbin:/usr/local/bin"
    if [ "$(id -u)" = 0 ]; then SUDO=''; elif hay sudo; then SUDO=sudo; elif hay doas; then SUDO=doas; else SUDO=ninguno; fi
  fi
  export PATH; info "$NOMBRE, $ARQ"
}
necesita_root() { if [ "$SUDO" = ninguno ]; then fallo "hay que instalar programas y este usuario no tiene sudo. Entra como root y repite."; fi; }

familia() {
  case " $ID $ID_LIKE " in
    *' alpine '*) echo apk ;; *' arch '* | *' archarm '*) echo pacman ;; *suse*) echo zypper ;; *' amzn '*) echo amzn ;;
    *' debian '* | *' ubuntu '* | *' raspbian '*) echo apt ;; *' fedora '* | *' rhel '* | *' centos '*) echo dnf ;;
    *) for g in apt-get:apt dnf:dnf zypper:zypper pacman:pacman apk:apk; do if hay "${g%%:*}"; then echo "${g#*:}"; return; fi; done; echo otra ;;
  esac
}
yum_() { if hay dnf; then $SUDO dnf -y -q install "$@"; else $SUDO yum -y -q install "$@"; fi; }
apt_() { $SUDO env DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a apt-get -y -qq -o DPkg::Lock::Timeout=300 "$@" >/dev/null; }
instala() {
  necesita_root
  [ ! -e /run/ostree-booted ] || fallo "este sistema es inmutable. Instala antes curl, git y Docker con rpm-ostree y repite."
  case $(familia) in
    apt) apt_ update && apt_ install "$@" ;; dnf | amzn) yum_ "$@" ;; zypper) $SUDO zypper -n -q install "$@" ;;
    pacman) $SUDO pacman -Sy --needed --noconfirm "$@" ;; apk) $SUDO apk add -q "$@" ;;
    *) fallo "no conozco el gestor de paquetes de $NOMBRE. Instala a mano: $*" ;;
  esac || fallo "no se han podido instalar: $*. El detalle está arriba."
}

basicos() {
  if [ "$SO" = mac ]; then
    if ! xcode-select -p >/dev/null 2>&1; then
      info "Instalo las herramientas de línea de comandos de Apple, que traen git. Tarda unos minutos."
      m=/tmp/.com.apple.dt.CommandLineTools.installondemand.in-progress; touch "$m"
      e=$(softwareupdate -l 2>/dev/null | sed -n 's/^.*Label: \(Command Line Tools.*\)$/\1/p' | sort -V | tail -1) || e=''
      if [ -n "$e" ]; then sudo softwareupdate -i "$e" || true; fi; rm -f "$m"
      if ! xcode-select -p >/dev/null 2>&1; then
        info "Acepta la ventana de Apple que se abre ahora. Yo espero."; xcode-select --install >/dev/null 2>&1 || true
        n=0; until xcode-select -p >/dev/null 2>&1; do n=$((n + 1)); [ $n -lt 360 ] || fallo "las herramientas de Apple no han terminado de instalarse. Repite cuando acaben."; sleep 5; done
      fi
    fi
  else
    falta=''; for p in curl git; do hay $p || falta="$falta $p"; done
    [ -e /etc/ssl/certs/ca-certificates.crt ] || [ -e /etc/pki/tls/certs/ca-bundle.crt ] || [ -d /etc/ssl/certs ] || falta="$falta ca-certificates"
    # shellcheck disable=SC2086
    if [ -n "$falta" ]; then info "Instalo:$falta"; instala $falta ca-certificates; fi
  fi
  info "$(git --version)"
}

vivo() { $D info >/dev/null 2>&1; }
compose_ok() { v=$($D compose version --short 2>/dev/null | sed 's/^v//') || return 1; case $v in '' | 0.* | 1.*) return 1 ;; 2.?.* | 2.?) return 1 ;; esac; $D buildx version >/dev/null 2>&1; }
# Compose y buildx oficiales, para sistemas cuyo paquete de Docker no los trae
complementos() {
  compose_ok && return 0
  necesita_root; info "Añado Docker Compose y buildx."; dir=/usr/local/lib/docker/cli-plugins; $SUDO mkdir -p "$dir"; [ "$ARQ" = arm64 ] && a=aarch64 || a=x86_64
  u=https://github.com/docker/compose/releases/latest/download/docker-compose-linux-$a
  baja "$u" "$TMP/compose" && baja "$u.sha256" "$TMP/compose.sha" || fallo "no se ha podido descargar Docker Compose."
  [ "$(sha "$TMP/compose")" = "$(cut -d' ' -f1 "$TMP/compose.sha")" ] || fallo "la descarga de Docker Compose está dañada."
  u=https://github.com/docker/buildx/releases/latest/download
  baja "$u/checksums.txt" "$TMP/buildx.sha" || fallo "no se ha podido descargar buildx."
  f=$(sed -n "s/^.*[ *]\(buildx-v[0-9.]*\.linux-$ARQ\)\$/\1/p" "$TMP/buildx.sha" | head -1)
  baja "$u/$f" "$TMP/buildx" || fallo "no se ha podido descargar buildx."
  grep -q "^$(sha "$TMP/buildx") .*$f\$" "$TMP/buildx.sha" || fallo "la descarga de buildx está dañada."
  $SUDO install -m 755 "$TMP/compose" "$dir/docker-compose"; $SUDO install -m 755 "$TMP/buildx" "$dir/docker-buildx"
  compose_ok || fallo "Docker no reconoce Compose. Actualiza Docker y repite."
}
docker_apt() {
  case " $ID $ID_LIKE " in *' ubuntu '*) b=ubuntu; c=${UBUNTU_CODENAME:-$VERSION_CODENAME}; r=noble ;; *) b=debian; c=${DEBIAN_CODENAME:-$VERSION_CODENAME}; r=trixie ;; esac
  u=https://download.docker.com/linux/$b
  # Derivadas y versiones en pruebas: la última estable de su base
  if [ -z "$c" ] || ! curl -fsSIL --connect-timeout 20 -o /dev/null "$u/dists/$c/Release"; then info "Docker no publica paquetes para «${c:-esta versión}»; uso los de $r."; c=$r; fi
  baja "$u/gpg" "$TMP/docker.asc" || fallo "no se ha podido descargar la clave de Docker."
  printf 'Types: deb\nURIs: %s\nSuites: %s\nComponents: stable\nArchitectures: %s\nSigned-By: /etc/apt/keyrings/docker.asc\n' "$u" "$c" "$ARQ" > "$TMP/docker.sources"
  $SUDO install -m 755 -d /etc/apt/keyrings; $SUDO install -m 644 "$TMP/docker.asc" /etc/apt/keyrings/docker.asc
  $SUDO rm -f /etc/apt/sources.list.d/docker.list; $SUDO install -m 644 "$TMP/docker.sources" /etc/apt/sources.list.d/docker.sources
  instala docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
}
docker_dnf() {
  case $ID in fedora) b=fedora ;; rhel) b=rhel ;; *) case " $ID_LIKE " in *' rhel '* | *' centos '*) b=centos ;; *) [ "$ID" = centos ] && b=centos || b=fedora ;; esac ;; esac
  baja "https://download.docker.com/linux/$b/docker-ce.repo" "$TMP/docker.repo" || fallo "no se ha podido descargar el repositorio de Docker."
  $SUDO install -m 644 "$TMP/docker.repo" /etc/yum.repos.d/docker-ce.repo
  yum_ docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin || fallo "no se ha podido instalar Docker. Si el aviso de arriba habla de podman o runc, quítalos y repite."
}
docker_linux() {
  if ! hay docker || docker --version 2>/dev/null | grep -qi podman; then
    necesita_root; [ ! -e /run/ostree-booted ] || fallo "este sistema es inmutable. Instala Docker con rpm-ostree y repite."
    info "Instalo Docker. Tarda un par de minutos."
    case $(familia) in
      apt) docker_apt ;; dnf) docker_dnf ;; amzn) yum_ docker ;; zypper) instala docker docker-compose docker-buildx ;; pacman) instala docker docker-compose docker-buildx ;;
      apk) grep -q '^[^#].*/community' /etc/apk/repositories || { sed -n 's#^\([^\#].*\)/main *$#\1/community#p' /etc/apk/repositories | head -1 | $SUDO tee -a /etc/apk/repositories >/dev/null; $SUDO apk update -q; }; instala docker docker-cli-compose docker-cli-buildx ;;
      *) fallo "no sé instalar Docker en $NOMBRE. Instálalo desde https://docs.docker.com/engine/install y repite." ;;
    esac
  fi
  if ! vivo; then
    # Puede estar en marcha pero reservado a root: se usa sudo en vez de dar al usuario ese permiso para siempre
    if [ -n "$SUDO" ] && [ "$SUDO" != ninguno ]; then D="$SUDO docker"; fi
    if ! vivo; then
      necesita_root; info "Arranco Docker."
      if [ -d /run/systemd/system ]; then $SUDO systemctl enable --now docker >/dev/null 2>&1 || true
      elif hay rc-update; then $SUDO rc-update add docker default >/dev/null 2>&1 || true; $SUDO rc-service docker start >/dev/null 2>&1 || true
      elif hay service; then $SUDO service docker start >/dev/null 2>&1 || true; fi
      n=0; until vivo; do n=$((n + 1)); [ $n -lt 45 ] || fallo "Docker está instalado pero no arranca. Reinicia el equipo y repite. Detalle: $($D info 2>&1 | tail -1)"; sleep 2; done
    fi
  fi
  if [ -d /run/systemd/system ] && ! systemctl is-enabled -q docker 2>/dev/null && ! systemctl is-enabled -q docker.socket 2>/dev/null; then info "Aviso: Docker no está puesto para arrancar con el equipo. Actívalo con: sudo systemctl enable docker"; fi
  complementos
}
docker_mac() {
  vivo && compose_ok && return 0
  if [ ! -d /Applications/Docker.app ] && [ ! -d /Applications/OrbStack.app ] && ! hay docker; then
    info "Hace falta Docker Desktop. Es gratis para uso personal; en empresas grandes necesita licencia: https://www.docker.com/legal/docker-subscription-service-agreement"
    pregunta "¿Aceptas su licencia y lo instalo?" || fallo "sin Docker no puedo seguir."
    info "Descargo Docker Desktop, unos 500 MB."; baja "https://desktop.docker.com/mac/main/$ARQ/Docker.dmg" "$TMP/Docker.dmg" || fallo "no se ha podido descargar Docker Desktop."
    hdiutil attach -nobrowse -quiet "$TMP/Docker.dmg" || fallo "no se ha podido abrir la descarga de Docker Desktop."
    v=/Volumes/Docker; app=$v/Docker.app; min=$(defaults read "$app/Contents/Info" LSMinimumSystemVersion 2>/dev/null || echo 0)
    if [ "$(printf '%s\n%s\n' "$min" "$(sw_vers -productVersion)" | sort -V | head -1)" != "$min" ]; then hdiutil detach -quiet "$v" || true; fallo "Docker Desktop pide macOS $min o posterior. Actualiza macOS y repite."; fi
    spctl --assess --type execute "$app" || { hdiutil detach -quiet "$v" || true; fallo "macOS no reconoce la firma de Docker Desktop."; }
    info "Te pedirá la contraseña del Mac."; sudo "$app/Contents/MacOS/install" --accept-license --user="$(id -un)" || { hdiutil detach -quiet "$v" || true; fallo "la instalación de Docker Desktop no ha terminado."; }
    hdiutil detach -quiet "$v" || true
  fi
  info "Arranco Docker."; for a in OrbStack Docker; do if [ -d "/Applications/$a.app" ]; then open -g -a "$a" || true; break; fi; done
  n=0; until vivo; do n=$((n + 1)); [ $n -lt 150 ] || fallo "Docker no termina de arrancar. Ábrelo, acepta lo que pida y repite."; [ $n != 20 ] || info "Sigo esperando. Si Docker muestra alguna ventana, acéptala."; sleep 2; done
  compose_ok || fallo "tu Docker es antiguo. Actualízalo y repite."
}

pon_gh() {
  if hay gh; then GH=$(command -v gh); return; fi
  GH=$HOME/.local/bin/gh; [ ! -x "$GH" ] || return 0
  info "Descargo la herramienta oficial de GitHub."; v=$(ultima cli/cli); n=${v#v}; [ "$SO" = mac ] && f=gh_${n}_macOS_$ARQ.zip || f=gh_${n}_linux_$ARQ.tar.gz; u=https://github.com/cli/cli/releases/download/$v
  baja "$u/$f" "$TMP/$f" && baja "$u/gh_${n}_checksums.txt" "$TMP/gh.sha" || fallo "no se ha podido descargar la herramienta de GitHub."
  grep -q "^$(sha "$TMP/$f") .*$f\$" "$TMP/gh.sha" || fallo "la descarga de la herramienta de GitHub está dañada."
  case $f in *.zip) (cd "$TMP" && unzip -q "$f") ;; *) tar xzf "$TMP/$f" -C "$TMP" ;; esac
  mkdir -p "$HOME/.local/bin"; cp "$TMP/${f%.zip}/bin/gh" "$GH" 2>/dev/null || cp "$TMP/${f%.tar.gz}/bin/gh" "$GH"; chmod 755 "$GH"
}
g() { if [ -n "$GH" ]; then GIT_TERMINAL_PROMPT=0 git -c credential.helper= -c "credential.helper=!'$GH' auth git-credential" "$@"; else GIT_TERMINAL_PROMPT=0 git "$@"; fi; }
acceso() {
  g ls-remote -q "$GIT_URL" HEAD >/dev/null 2>&1 && return 0
  curl -sSI --connect-timeout 20 -o /dev/null https://github.com || fallo "no llego a GitHub. Revisa la conexión."
  pon_gh
  if ! "$GH" auth status -h github.com >/dev/null 2>&1; then
    (: < /dev/tty) 2>/dev/null || fallo "el repositorio es privado. Define GH_TOKEN con un token que pueda leerlo y repite."
    info "El repositorio es privado. Abre https://github.com/login/device en cualquier navegador, también en el móvil, y escribe el código que sale abajo."
    "$GH" auth login -h github.com -p https --web < /dev/tty || fallo "no se ha completado el acceso a GitHub."
  fi
  g ls-remote -q "$GIT_URL" HEAD >/dev/null 2>&1 || fallo "tu cuenta de GitHub no puede leer $REPO."
}
codigo() {
  aqui=''; case $0 in */instalar.sh | instalar.sh) aqui=$(cd "$(dirname "$0")" && pwd) ;; esac
  if [ -z "$CARPETA" ] && [ -n "$aqui" ] && [ -f "$aqui/docker-compose.yml" ] && [ -d "$aqui/engine" ]; then CARPETA=$aqui; fi
  if [ -z "$CARPETA" ] && [ -f "$HOME/brassia/.env" ] && [ ! -e "$HOME/brau-meister" ]; then CARPETA=$HOME/brassia; fi
  CARPETA=${CARPETA:-$HOME/brau-meister}; case $CARPETA in /*) ;; *) CARPETA=$PWD/$CARPETA ;; esac
  if [ -d "$CARPETA/.git" ]; then
    if [ -n "$(git -C "$CARPETA" status --porcelain --untracked-files=no)" ]; then info "Hay cambios tuyos en $CARPETA: uso ese código sin actualizarlo."
    else acceso; g -C "$CARPETA" pull --ff-only -q "$GIT_URL" main || fallo "el código de $CARPETA no se puede actualizar solo. Revísalo con git."; info "Código actualizado."; fi
  elif [ -f "$CARPETA/docker-compose.yml" ]; then info "Uso el código que ya está en $CARPETA."
  else
    [ ! -e "$CARPETA" ] || [ -z "$(ls -A "$CARPETA")" ] || fallo "$CARPETA ya existe y no es Brau meister. Elige otra con --carpeta."
    acceso; g clone -q -b main "$GIT_URL" "$CARPETA" || fallo "no se ha podido descargar el código."; info "Descargado en $CARPETA"
  fi
  cd "$CARPETA"
}

libre() { c=0; curl -s --noproxy '*' -m 3 -o /dev/null "http://127.0.0.1:$1/" || c=$?; [ $c = 7 ]; }
# La app se llamaba Brassia: una instalación de entonces sigue usando su base, con su nombre interno
antigua() {
  if [ -f .env ] && ! grep -q '^COMPOSE_PROJECT_NAME=' .env && $D volume inspect brassia_datos >/dev/null 2>&1; then
    [ -z "$(tail -c1 .env)" ] || echo >> .env; printf 'COMPOSE_PROJECT_NAME=brassia\nDB_NAME=brassia\n' >> .env
  fi
}
con_datos() { $D volume inspect brau-meister_datos >/dev/null 2>&1 || $D volume inspect brassia_datos >/dev/null 2>&1; }
configura() {
  antigua
  [ -n "$PUERTO" ] || [ ! -f .env ] || PUERTO=$(sed -n 's/^PORT=//p' .env); PUERTO=${PUERTO:-8080}
  if ! libre "$PUERTO" && ! DB_PASSWORD=x $D compose ps web --format '{{.Ports}}' 2>/dev/null | grep -q ":$PUERTO->"; then fallo "otro programa usa el puerto $PUERTO. Repite con otro, por ejemplo: --puerto 8090"; fi
  if [ ! -f .env ]; then
    # La contraseña de la base va en .env. Si la base ya existe, una nueva no serviría
    if con_datos; then fallo "este equipo ya tiene datos de Brau meister de otra carpeta. Ejecuta el instalador allí con --carpeta, o copia aquí su archivo .env."; fi
    if [ -z "$BIND" ]; then
      if [ "$SI" = 0 ] && pregunta "¿Quieres abrirla también desde el móvil y otros equipos de tu red? No tiene contraseña."; then BIND=0.0.0.0; else BIND=127.0.0.1; fi
    fi
    (umask 077; printf 'DB_PASSWORD=%s\nPORT=%s\nBIND=%s\n' "$(LC_ALL=C tr -dc a-f0-9 < /dev/urandom | dd bs=48 count=1 2>/dev/null)" "$PUERTO" "$BIND" > .env)
    [ "$(sed -n 's/^DB_PASSWORD=//p' .env | tr -d '\n' | wc -c)" -ge 32 ] || { rm -f .env; fallo "no se ha podido crear la contraseña de la base."; }
  else
    pon() { awk -v k="$1" -v v="$2" -F= '$1==k{print k"="v;h=1;next}{print}END{if(!h)print k"="v}' .env > "$TMP/env" && cat "$TMP/env" > .env; }
    pon PORT "$PUERTO"; [ -z "$BIND" ] || pon BIND "$BIND"
  fi
  BIND=$(sed -n 's/^BIND=//p' .env); BIND=${BIND:-127.0.0.1}
  mkdir -p datos; chmod 755 datos
  if [ -n "$MDB" ]; then
    if con_datos; then info "Ya hay una base en marcha: carga el .mdb desde «Copias e importar». No lo sustituyo yo."
    else cp "$MDB" datos/ && chmod 644 "datos/$(basename "$MDB")"; info "Base de datos preparada: $(basename "$MDB")"; fi
  fi
  info "Puerto $PUERTO, $([ "$BIND" = 127.0.0.1 ] && echo 'solo desde este equipo' || echo 'visible en tu red')"
}
recursos() {
  l=$(df -Pk "$CARPETA" | awk 'NR==2{print int($4/1048576)}'); [ "$l" -ge 5 ] || info "Aviso: quedan $l GB libres y la construcción usa unos 4."
  if [ -r /proc/meminfo ]; then m=$(awk '/^(MemTotal|SwapTotal)/{s+=$2}END{print int(s/1024)}' /proc/meminfo); [ "$m" -ge 1800 ] || info "Aviso: hay $m MB entre memoria e intercambio. Si la construcción se corta, añade 2 GB de intercambio."; fi
}
arranca() {
  recursos; info "La primera vez tarda entre 2 y 15 minutos, según el equipo."
  # shellcheck disable=SC2086
  if ! $D compose up -d --build --wait; then $D compose ps; $D compose logs --tail 30; fallo "los contenedores no han arrancado. El detalle está arriba."; fi
  h=127.0.0.1; [ "$BIND" = 0.0.0.0 ] || h=$BIND
  curl -fs --noproxy '*' -m 10 "http://$h:$PUERTO/api/health" | grep -q '"ok":true' || fallo "la web no responde en el puerto $PUERTO."
  echo docker > .modo
}
direcciones() {
  printf '\n\033[32mBrau meister está funcionando.\033[0m\n'; [ "$BIND" = 0.0.0.0 ] || [ "$BIND" = 127.0.0.1 ] || { info "http://$BIND:$PUERTO"; return; }
  info "En este equipo:   http://localhost:$PUERTO"
  if [ "$BIND" = 0.0.0.0 ]; then
    if [ "$SO" = mac ]; then ips=$(for i in 0 1 2 3 4 5 6 7 8; do ipconfig getifaddr en$i 2>/dev/null || true; done); else ips=$(ip -4 -o addr show scope global 2>/dev/null | awk '$2!~/^(docker|br-|veth)/{sub("/.*","",$4);print $4}' || true); [ -n "$ips" ] || ips=$(hostname -I 2>/dev/null | tr ' ' '\n' | grep -v '^172\.\|:' || true); fi
    for i in $ips; do info "Desde tu red:     http://$i:$PUERTO"; done
  fi
  info "Carpeta:          $CARPETA"; info "Actualizar:       sh $CARPETA/instalar.sh"; info "Parar / arrancar: $CARPETA/stop.sh  y  $CARPETA/start.sh"
  if [ "$SO" = mac ]; then info "Para que arranque con el Mac, activa el inicio automático en los ajustes de Docker."; open "http://localhost:$PUERTO" 2>/dev/null || true; else info "Arranca sola al encender el equipo."; fi
}

main() {
  while [ $# -gt 0 ]; do
    case $1 in
      --puerto | --carpeta | --datos) [ $# -ge 2 ] || fallo "falta el valor de $1."; case $1 in --puerto) PUERTO=$2 ;; --carpeta) CARPETA=$2 ;; --datos) MDB=$2 ;; esac; shift ;;
      --red) BIND=0.0.0.0 ;; --solo-local) BIND=127.0.0.1 ;; --si | -y) SI=1 ;; --ayuda | -h | --help) ayuda; exit 0 ;; *) ayuda >&2; fallo "no conozco la opción $1." ;;
    esac; shift
  done
  case $PUERTO in '') ;; *[!0-9]*) fallo "el puerto tiene que ser un número." ;; *) { [ "$PUERTO" -ge 1 ] && [ "$PUERTO" -le 65535 ]; } || fallo "el puerto tiene que estar entre 1 y 65535." ;; esac
  if [ -n "$MDB" ]; then [ -r "$MDB" ] || fallo "no encuentro $MDB."; case $MDB in *.[mM][dD][bB]) ;; *) fallo "--datos espera un archivo .mdb." ;; esac; MDB=$(cd "$(dirname "$MDB")" && pwd)/$(basename "$MDB"); fi
  TMP=$(mktemp -d); trap limpiar EXIT; trap 'exit 130' INT TERM
  paso "Tu equipo"; sistema
  paso "Programas básicos"; basicos
  paso "Docker"; if [ "$SO" = mac ]; then docker_mac; else docker_linux; fi; info "$($D --version)"
  paso "Código"; codigo
  paso "Configuración"; configura
  paso "Construir y arrancar"; arranca
  direcciones
}
main "$@"
