# Brau meister

App de Álvaro para llevar y predecir sus elaboraciones de cerveza. Habla en español. Los textos de la interfaz también van en español, claros y sin jerga.

## Estructura
- `engine/`: cálculo puro en TypeScript, compartido por web y API. `simulate.ts` (modelo), `legacy.ts` y `brau.ts` (fórmulas originales de la base de Access, existencias, costes, aprendizaje), `tables.ts` (definición única de las 16 tablas y su equivalencia con Access).
- `api/`: Fastify. `db.ts` genera el esquema desde `tables.ts` y usa PostgreSQL (con `PGHOST`) o PGlite (sin él).
- `web/`: React, Vite, Zustand y React Three Fiber. Todo se carga de una vez con `/api/todo` y se calcula en el navegador.
- `listo/`: versión compilada para arrancar sin Docker. Se regenera con `npm run listo`.

## Comandos
- `./start.sh` y `./stop.sh`: arrancar y parar
- Los `.command` son atajos del Mac de Álvaro: no se suben, están en `.gitignore`
- `sh instalar.sh`: instala o actualiza en cualquier Linux o macOS. Es POSIX sh: compruébalo con `shellcheck -s sh`
- `npm ci`, `npm test`, `npm run typecheck`, `npm run build`
- `node scripts/prueba-api.mjs http://localhost:8080 [archivo.mdb]`: prueba la API en marcha y deja los datos como estaban
- `docker compose up -d --build --wait`

## Reglas
- `datos/*.mdb` y la base contienen datos reales: no los borres ni los subas a ningún sitio. El repositorio de GitHub es público.
- Un cambio de esquema es una migración nueva al final de `MIGRATIONS`; no edites las existentes. La primera se genera desde `tables.ts`, así que una columna nueva allí también necesita su migración.
- Las fórmulas de `legacy.ts` y `ficha()` reproducen la base de Access: si cambian, deja de cuadrar el histórico.
- Existencias = compras (sin las del 1-1-2010) + regularización − ingredientes gastados.
- La app se llamaba Brassia. Las instalaciones de entonces llevan `COMPOSE_PROJECT_NAME=brassia` y `DB_NAME=brassia` en `.env`: sin esas líneas Docker crearía una base vacía. No las quites.
