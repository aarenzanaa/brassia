# Brau meister

Una web para hacer cerveza en casa: apunta tus elaboraciones, controla el almacén, calcula cómo va a salir la cerveza y la sirve de un grifo en 3D. Funciona en tu propio ordenador. Tus datos no salen de él.

![El grifo de la taberna, con los mandos de temperatura y gas](docs/grifo.webp)

**Ir a:** [Instalar](#1-instalar) · [Entrar](#2-entrar) · [Parar](#3-parar) · [Arrancar](#4-arrancar) · [Actualizar](#5-actualizar) · [Copia de seguridad](#6-guardar-una-copia) · [Si algo falla](#si-algo-falla)

No hace falta saber programar. Solo hay que copiar y pegar unas líneas.

## Qué necesitas

- Un Mac o un ordenador con Linux, de 64 bits. Vale una Raspberry Pi 4 o 5 con el sistema de 64 bits.
- Unos 5 GB libres y conexión a internet durante la instalación.
- La contraseña con la que instalas programas en ese ordenador.

¿Tienes Windows? Instala antes [WSL](https://learn.microsoft.com/es-es/windows/wsl/install), abre «Ubuntu» y sigue los pasos de Linux.

## 1. Instalar

Se hace una sola vez.

**Paso 1. Abre la Terminal.** Es una ventana donde se escriben órdenes.

- **Mac:** pulsa `Cmd` + `Espacio`, escribe `Terminal` y pulsa `Intro`.
- **Linux:** pulsa `Ctrl` + `Alt` + `T`, o busca «Terminal» en el menú.

**Paso 2. Copia esta línea entera, pégala en la Terminal y pulsa `Intro`:**

```
curl -fsSL https://raw.githubusercontent.com/aarenzanaa/brau-meister/main/instalar.sh | sh
```

**Paso 3. Contesta a lo que te pregunte.** Para decir que sí, escribe `s` y pulsa `Intro`.

| Si aparece | Qué hacer |
|---|---|
| `Password` o `contraseña` | Escribe la de tu ordenador y pulsa `Intro`. **No se ve nada mientras escribes: es normal.** |
| ¿Aceptas su licencia y lo instalo? | Solo en Mac. Se refiere a Docker, el programa que hace funcionar la web. Di que sí. |
| ¿Quieres abrirla también desde el móvil y otros equipos de tu red? | Sí, si la quieres ver en el móvil. No, si solo la usarás en ese ordenador. |

**Paso 4. Espera.** Tarda entre 2 y 15 minutos y salen muchas letras. Ha terminado cuando lees:

```
Brau meister está funcionando.
```

## 2. Entrar

**En el mismo ordenador:** abre el navegador (Chrome, Safari, Firefox…) y escribe arriba, donde van las direcciones:

```
http://localhost:8080
```

Guárdala en favoritos. No tiene usuario ni contraseña.

**Desde el móvil u otro ordenador:** tiene que estar en la misma wifi. La dirección sale al final de la instalación, junto a «Desde tu red». Se parece a esta, con otros números:

```
http://192.168.1.50:8080
```

Escríbela con `http://` delante. Si al instalar dijiste que no querías abrirla a la red, mira [cómo cambiarlo](#no-puedo-entrar-desde-el-móvil).

## 3. Parar

Abre la Terminal, pega esto y pulsa `Intro`:

```
~/brau-meister/stop.sh
```

Tus datos se conservan.

## 4. Arrancar

Abre la Terminal, pega esto y pulsa `Intro`:

```
~/brau-meister/start.sh
```

Cuando diga `Brau meister está en marcha`, ya puedes [entrar](#2-entrar).

¿Hay que hacerlo cada vez que enciendes el ordenador?

- **Linux:** no, arranca sola, salvo que la hubieras parado tú.
- **Mac:** sí, o abre Docker y activa en sus ajustes que se inicie al encender el Mac.

## 5. Actualizar

Pega la misma línea de la instalación. Descarga lo nuevo y **no toca tus datos**.

## 6. Guardar una copia

1. Entra en la web y ve a **Copias e importar**. En el móvil está dentro de **Más**.
2. Pulsa **Descargar una copia de todo**.
3. Guarda ese archivo en otro sitio: un USB, la nube o tu correo.

**Para recuperarla, o para llevar tus cervezas a otro ordenador:** entra en esa misma pantalla, elige el archivo y pulsa **Sustituir mis datos por…**. Lo que hubiera antes se cambia por lo de la copia.

¿Vienes de la base de datos antigua de Access? Es igual, eligiendo el archivo `Brau meister_bs.mdb`.

## Si algo falla

### «Falta Docker» o «Docker no arranca»

Reinicia el ordenador. En Mac, abre después la aplicación **Docker**, espera a que termine de cargar y acepta lo que pida. Luego usa [arrancar](#4-arrancar).

### «curl: command not found»

A tu Linux le falta un programa. En Ubuntu, Debian o Raspberry Pi, pega esto y repite la instalación:

```
sudo apt update && sudo apt install -y curl
```

### «Otro programa usa el puerto 8080»

Instálala con otro número, por ejemplo el 8090:

```
curl -fsSL https://raw.githubusercontent.com/aarenzanaa/brau-meister/main/instalar.sh | sh -s -- --puerto 8090
```

A partir de ahí, entra en `http://localhost:8090`.

### No puedo entrar desde el móvil

1. Comprueba que el móvil usa la misma wifi, no los datos ni una red de invitados.
2. Ábrela a tu red con esta línea. Al terminar verás la dirección para el móvil:

```
~/brau-meister/instalar.sh --red
```

### La página no carga

Usa [arrancar](#4-arrancar). Si sigue igual, pega esto, copia lo que salga y [abre un aviso](https://github.com/aarenzanaa/brau-meister/issues):

```
cd ~/brau-meister && docker compose logs --tail 50
```

Si responde `permission denied`, escribe `sudo` delante de `docker` y repite.

## Desinstalar

Descarga antes una copia si quieres conservar tus cervezas. **Esto borra también los datos y no se puede deshacer:**

```
cd ~/brau-meister && docker compose down -v
```

Si responde `permission denied`, escribe `sudo` delante de `docker` y repite. Después borra la carpeta `brau-meister` de tu carpeta personal. Docker sigue instalado.

## Importante

No tiene contraseña: cualquiera que esté en tu red puede ver y cambiar los datos si la abriste a la red. **No la publiques en internet.**

---

<details>
<summary><b>Para quien sabe un poco más</b></summary>

### Opciones del instalador

| Opción | Qué hace |
|---|---|
| `--red` / `--solo-local` | Visible en la red local, o solo en ese equipo |
| `--puerto 8090` | Otro puerto |
| `--carpeta ruta` | Otra carpeta. Por defecto, `~/brau-meister` |
| `--datos archivo.mdb` | Carga una base de Access en el primer arranque |
| `--si` | Sin preguntas. En macOS acepta la licencia de Docker Desktop |

Sistemas: Debian, Ubuntu, Raspberry Pi OS, Fedora, RHEL, Rocky, Alma, CentOS, Amazon Linux, openSUSE, Arch, Alpine y derivados; macOS en las versiones que admita Docker Desktop. ARM o Intel/AMD, siempre de 64 bits.

### Cómo está hecho

Tres contenedores: web (React y Nginx), API (Node y Fastify) y PostgreSQL. El cálculo está en `engine`, en TypeScript, y lo comparten la web y la API. La configuración (puerto, red y contraseña de la base) está en `.env`.

Sin el instalador: copia `.env.example` a `.env`, pon `DB_PASSWORD` y ejecuta `docker compose up -d --build`. En Linux puede hacer falta `sudo` delante de `docker`.

Docker abre el puerto aunque el cortafuegos `ufw` lo tenga cerrado.

### Copia de la base desde fuera

    docker compose exec -T db sh -c 'pg_dump -U $POSTGRES_USER -Fc $POSTGRES_DB' > copia.dump
    docker compose exec -T db sh -c 'pg_restore -U $POSTGRES_USER -d $POSTGRES_DB --clean --if-exists' < copia.dump

### Precisión

El motor aprende de las densidades que mides. Al predecir elaboraciones reales sin haberlas usado para aprender, el error medio fue de unos 5 puntos en la densidad inicial, 3 en la final y 0,6 % de alcohol. El tamaño de la tolva y la separación de rodillos se ponen en «Mi equipo».

### Desarrollo

`npm ci`, `npm test`, `npm run typecheck`, `npm run build`. Tras cambiar el código, `./instalar.sh` reconstruye los contenedores.

</details>
