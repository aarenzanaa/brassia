# Brassia

Registro, almacén y simulador de cerveza. Sustituye a «Brau meister» (Access) y conserva todos sus datos.

## Arrancar

Doble clic en **Abrir Brassia.command**. Se abre en http://localhost:8095.

- Con Docker en marcha usa tres contenedores: web (React y Nginx), API (Node) y PostgreSQL.
- Sin Docker usa Node 20 o posterior con un PostgreSQL incorporado, en la carpeta `base-de-datos`.
- La primera elección queda en `.modo`. Las dos bases son distintas: para pasar de una a otra, descarga una copia en «Copias e importar», borra `.modo` y restaúrala después.

A mano: copia `.env.example` a `.env`, pon `DB_PASSWORD` y ejecuta `docker compose up -d --build`.

## Datos

En el primer arranque importa el `.mdb` de la carpeta `datos`. Para traer una versión más nueva, usa «Copias e importar». Antes de sustituir nada se guarda una copia automática, y se conservan las 20 últimas.

Copia de seguridad desde fuera:

    docker compose exec -T db pg_dump -U brassia -Fc brassia > copia.dump
    docker compose exec -T db pg_restore -U brassia -d brassia --clean --if-exists < copia.dump

## Seguridad

No tiene usuarios ni contraseña y solo escucha en este equipo. Para abrirla a la red local, cambia `BIND` en `.env`. No la publiques en internet.

## Precisión

El motor aprende de las densidades medidas. Al predecir cada elaboración sin haberla usado para aprender, el error medio es de unos 5 puntos en la densidad inicial, 3 en la final y 0,6 % de alcohol. El tamaño de la tolva y la separación de rodillos no estaban en Brau meister: pon los tuyos en «Mi equipo».

Si cambias el código, doble clic en `Actualizar Brassia.command` para reconstruir los contenedores. Los datos no se tocan.
