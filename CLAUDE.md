# Brau meister

App de Álvaro para llevar y predecir sus elaboraciones de cerveza. Habla en español. Los textos de la interfaz también van en español, claros y sin jerga.

## Estructura
- `engine/`: cálculo puro en TypeScript, compartido por web y API. `simulate.ts` (modelo), `legacy.ts` y `brau.ts` (fórmulas originales de la base de Access, existencias, costes, aprendizaje), `tables.ts` (definición única de las 18 tablas; las marcadas `propia` no vienen de Access), `dia.ts` (pasos y correcciones del día de elaboración), `fermentacion.ts`, `cata.ts`, `disenar.ts` (receta a medida), `ejemplo.ts` (datos de ejemplo y base para empezar de cero).
- `api/`: Fastify. `db.ts` genera el esquema desde `tables.ts` y usa PostgreSQL (con `PGHOST`) o PGlite (sin él).
- `web/`: React, Vite, Zustand y React Three Fiber. Todo se carga de una vez con `/api/todo` y se calcula en el navegador.
- `listo/`: versión compilada para arrancar sin Docker. Se regenera con `npm run listo`.

## Comandos
- `./start.sh` y `./stop.sh`: arrancar y parar
- `./update.sh`: copia los datos en `copias/`, trae lo último de `main` y reconstruye; si no arranca, vuelve atrás. También se usa con `curl … | sh` sobre instalaciones viejas, así que no puede depender de archivos nuevos
- Los `.command` son atajos del Mac de Álvaro: no se suben, están en `.gitignore`
- `sh instalar.sh`: instala o actualiza en cualquier Linux o macOS. Es POSIX sh: compruébalo con `shellcheck -s sh`
- `npm ci`, `npm test`, `npm run typecheck`, `npm run listo`, `npm run test:api`, `npm run test:web`
- `node scripts/prueba-api.mjs http://localhost:8080 [archivo.mdb]`: prueba la API en marcha y deja los datos como estaban
- `docker compose up -d --build --wait`

## Aspecto
Blanco, azul marino y amarillo; IBM Plex Sans. El azul es para lo interactivo y el amarillo para la acción principal y lo que pide atención. El rojo, solo para errores, borrar y lo que falta. Nada de tonos pastel por sección. El icono se dibuja con `web/texturas/icono.py`. Las variables están al principio de `styles.css` y la identidad, al final.

## Navegación
Cinco secciones: Inicio, Elaborar (`Elegir.tsx`, y de ahí receta, a medida y día de elaboración), Cervezas (ficha, grifo y estadísticas), Almacén y Más. La receta es un asistente de 7 pasos (`Brew.tsx`, `irPaso` y `pasoDe` en `store.ts`): una pregunta por paso y la vista previa al lado; una receta ya hecha se abre por el resumen. Una acción principal por pantalla y palabras junto a las cifras técnicas. Usa todo el ancho y enseña los datos útiles; pliega con `Mas` solo lo que casi nadie toca. Antes de añadir una entrada al menú, busca dónde encaja en estas cinco.

## Color en el 3D
La cerveza se tiene que ver del color de su ficha (`s.hex`) en todos los equipos y en el vaso. `web/src/tres/color.ts` deshace el tono ACES de la escena: si cambias la exposición, usa `EXPOSICION`; si cambias materiales o luces, mide el color en una captura.

## Reglas
- El día de elaboración en marcha se guarda en `ajustes` (clave `jornada`) y se comparte entre pantallas: gana el cambio con `mod` más alto.
- Importar de Access no borra catas ni lecturas (`conservar` en `db.ts`).
- `datos/*.mdb` y la base contienen datos reales: no los borres ni los subas a ningún sitio. El repositorio de GitHub es público.
- Un cambio de esquema es una migración nueva al final de `MIGRATIONS`; no edites las existentes. La primera se genera desde `tables.ts`, así que una columna nueva allí también necesita su migración.
- Las fórmulas de `legacy.ts` y `ficha()` reproducen la base de Access: si cambian, deja de cuadrar el histórico.
- Existencias = compras (sin las del 1-1-2010) + regularización − ingredientes gastados.
- La app se llamaba Brassia. Las instalaciones de entonces llevan `COMPOSE_PROJECT_NAME=brassia` y `DB_NAME=brassia` en `.env`: sin esas líneas Docker crearía una base vacía. No las quites.
