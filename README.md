# Brassia

Registro, almacén y simulador de cerveza. Sustituye a «Brau meister» (Access) y conserva todos sus datos.

## Instalar en un equipo nuevo

Un solo archivo para Linux y macOS, con ARM o Intel/AMD de 64 bits:

    sh instalar.sh

Instala lo que falte (curl, git y Docker), descarga este repositorio, lo construye y lo deja en http://localhost:8080. Si se repite, actualiza el código sin tocar los datos.

| Opción | Qué hace |
|---|---|
| `--red` / `--solo-local` | Visible desde la red local, o solo desde ese equipo |
| `--datos archivo.mdb` | Carga la base de Brau meister en el primer arranque |
| `--puerto 8090` | Otro puerto |
| `--carpeta ruta` | Otra carpeta. Por defecto, `~/brassia` |
| `--si` | Sin preguntas. En macOS acepta la licencia de Docker Desktop |

Como el repositorio es privado, copia `instalar.sh` al equipo nuevo o bájalo desde GitHub con tu sesión. Al llegar a la descarga te da un código para autorizarlo desde cualquier navegador, también el del móvil. Sin pantalla: define `GH_TOKEN` antes de ejecutarlo.

Sistemas: Debian, Ubuntu, Raspberry Pi OS de 64 bits, Fedora, RHEL, Rocky, Alma, CentOS, Amazon Linux, openSUSE, Arch, Alpine y sus derivados; macOS en las versiones que admita Docker Desktop.

**Tus datos no están en este repositorio.** Para llevarlos a otro equipo, descarga una copia en «Copias e importar» y restáurala en el nuevo, o usa `--datos` con el `.mdb`.

## Arrancar en el Mac

Doble clic en **Abrir Brassia.command**. Se abre en http://localhost:8080.

- Con Docker en marcha usa tres contenedores: web (React y Nginx), API (Node) y PostgreSQL.
- Sin Docker usa Node 20 o posterior con un PostgreSQL incorporado, en la carpeta `base-de-datos`. Antes hay que compilar con `npm ci && npm run listo`.
- La primera elección queda en `.modo`. Las dos bases son distintas: para pasar de una a otra, descarga una copia en «Copias e importar», borra `.modo` y restaúrala después.

A mano: copia `.env.example` a `.env`, pon `DB_PASSWORD` y ejecuta `docker compose up -d --build`.

## Datos

En el primer arranque importa el `.mdb` de la carpeta `datos`. Para traer una versión más nueva, usa «Copias e importar». Antes de sustituir nada se guarda una copia automática, y se conservan las 20 últimas.

Copia de seguridad desde fuera:

    docker compose exec -T db pg_dump -U brassia -Fc brassia > copia.dump
    docker compose exec -T db pg_restore -U brassia -d brassia --clean --if-exists < copia.dump

## Seguridad

No tiene usuarios ni contraseña y, salvo que elijas otra cosa, solo escucha en este equipo. Para abrirla a la red local, cambia `BIND` en `.env`. No la publiques en internet: Docker abre el puerto aunque el cortafuegos `ufw` lo tenga cerrado.

## Precisión

El motor aprende de las densidades medidas. Al predecir cada elaboración sin haberla usado para aprender, el error medio es de unos 5 puntos en la densidad inicial, 3 en la final y 0,6 % de alcohol. El tamaño de la tolva y la separación de rodillos no estaban en Brau meister: pon los tuyos en «Mi equipo».

**Subir a GitHub.command** sube los cambios de la carpeta. Nunca incluye la base de datos ni la contraseña.

Si cambias el código, doble clic en `Actualizar Brassia.command` para reconstruir los contenedores. Los datos no se tocan.
