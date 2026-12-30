<img src="web/public/icono.svg" alt="" width="96">

# Brau meister

Una web para hacer cerveza en casa. Funciona en tu propio ordenador y tus datos no salen de él.

![Página de inicio](docs/inicio.webp)

- **Antes:** te guía para crear la receta en 7 pasos y te dice si vas bien para el estilo que buscas. También puede proponerte una con lo que tienes en el almacén.
- **El día de elaboración:** te guía paso a paso, con cronómetros y avisos para cada lúpulo. Si te desvías, te dice cómo corregirlo.
- **Después:** sigue la fermentación, te dice cuándo embotellar, guarda tus catas y cambia la receta según lo que opinéis.
- **Siempre:** almacén, costes, calculadoras y tu cerveza servida de un grifo en 3D.

La primera vez puedes empezar de cero, con tus datos o con una cervecería de ejemplo para probarlo todo.

<details>
<summary><b>Más capturas</b></summary>

![Elaborar, con el filtro de recetas para las que tienes todos los ingredientes](docs/elaborar.webp)

![Una receta paso a paso, con lo que pide el estilo y cómo va quedando](docs/receta.webp)

![Ayúdame a elegir, con la cerveza en 3D y la lista de compra](docs/sugerencias.webp)

![Cronómetro del hervido, con los avisos de cada lúpulo](docs/dia.webp)

![El grifo de la taberna, con los mandos de temperatura y gas](docs/grifo.webp)

</details>

No hace falta saber programar. Solo hay que copiar y pegar unas líneas.

**Elige tu ordenador:** [macOS](#macos) · [Linux](#linux) · [Windows](#windows)

**Necesitas** un ordenador de 64 bits, unos 5 GB libres, internet durante la instalación y la contraseña con la que instalas programas.

Pulsa en cada línea para desplegarla.

## macOS

Para cualquier Mac con chip de Apple o Intel, con una versión de macOS reciente.

<details>
<summary><b>Descargar e instalar</b></summary>

Se hace una sola vez.

1. **Abre la Terminal.** Pulsa `Cmd` + `Espacio`, escribe `Terminal` y pulsa `Intro`.
2. **Copia esta línea entera, pégala con `Cmd` + `V` y pulsa `Intro`:**

```bash
curl -fsSL https://raw.githubusercontent.com/aarenzanaa/brau-meister/main/instalar.sh | sh
```

3. **Contesta a lo que te pregunte.** Para decir que sí, escribe `s` y pulsa `Intro`.

| Si aparece | Qué hacer |
|---|---|
| Una ventana de Apple sobre «herramientas de línea de comandos» | Pulsa **Instalar** y espera. |
| ¿Aceptas su licencia y lo instalo? | Es Docker Desktop, el programa que hace funcionar la web. Di que sí. |
| `Password` | La contraseña con la que entras en tu Mac. **No se ve nada mientras escribes: es normal.** |
| Una ventana de Docker | Acepta lo que pida. No hace falta crear una cuenta. |
| ¿Quieres abrirla también desde el móvil…? | Sí, si la quieres ver en el móvil. |

4. **Espera** entre 2 y 15 minutos. Ha terminado cuando lees:

```
Brau meister está funcionando.
```

Se abre sola en el navegador.

</details>

<details>
<summary><b>Entrar</b></summary>

**En el Mac:** abre el navegador y escribe arriba, donde van las direcciones:

```
http://localhost:8080
```

Guárdala en favoritos. No tiene usuario ni contraseña.

**Desde el móvil u otro ordenador**, en la misma wifi: usa la dirección que salió al final de la instalación, junto a «Desde tu red». Se parece a `http://192.168.1.50:8080`, con otros números. Escríbela con `http://` delante.

</details>

<details>
<summary><b>Arrancar</b></summary>

Abre la Terminal, pega esto y pulsa `Intro`. Si Docker está cerrado, lo abre:

```bash
~/brau-meister/start.sh
```

Cuando diga `Brau meister está en marcha`, ya puedes entrar.

Para no tener que hacerlo cada vez que enciendes el Mac: abre **Docker**, entra en sus ajustes y activa que se inicie al iniciar sesión.

</details>

<details>
<summary><b>Parar</b></summary>

```bash
~/brau-meister/stop.sh
```

Tus datos se conservan.

</details>

<details>
<summary><b>Actualizar</b></summary>

Pega esta línea. Sirve **aunque la instalaras hace tiempo**: no hace falta desinstalar ni descargar nada antes.

```bash
curl -fsSL https://raw.githubusercontent.com/aarenzanaa/brau-meister/main/update.sh | sh
```

**Tus datos no se pierden.** Antes de cambiar nada guarda una copia en la carpeta `copias`, dentro de `brau-meister`. Si la versión nueva no arranca, vuelve a la que tenías.

Ha terminado cuando lees `Brau meister está al día`. Si en el navegador sigues viendo lo de antes, recarga la página.

**¿La instalaste en otra carpeta?** Dile cuál al final, con tu ruta:

```bash
curl -fsSL https://raw.githubusercontent.com/aarenzanaa/brau-meister/main/update.sh | sh -s -- --carpeta /ruta/de/la/carpeta
```

</details>

<details>
<summary><b>Si algo falla</b></summary>

**«Docker no arranca» o «Falta Docker».** Abre la aplicación **Docker**, espera a que termine de cargar y acepta lo que pida. Luego vuelve a arrancar. Si sigue igual, reinicia el Mac.

**«Docker Desktop pide macOS…».** Tu macOS es antiguo para Docker. Actualízalo en **Ajustes del Sistema > General > Actualización de software**.

**«Otro programa usa el puerto 8080».** Instálala con otro número y entra después en `http://localhost:8090`:

```bash
curl -fsSL https://raw.githubusercontent.com/aarenzanaa/brau-meister/main/instalar.sh | sh -s -- --puerto 8090
```

**No puedo entrar desde el móvil.** Comprueba que usa la misma wifi, no los datos ni una red de invitados. Si al instalar dijiste que no querías abrirla a tu red, pega esto y al final verás la dirección:

```bash
~/brau-meister/instalar.sh --red
```

**La página no carga.** Arranca otra vez. Si sigue igual, pega esto, copia lo que salga y [abre un aviso](https://github.com/aarenzanaa/brau-meister/issues):

```bash
cd ~/brau-meister && docker compose logs --tail 50
```

</details>

<details>
<summary><b>Desinstalar</b></summary>

Descarga antes una [copia](#guardar-y-recuperar-tus-datos) si quieres conservar tus cervezas. **Esto borra también los datos y no se puede deshacer:**

```bash
cd ~/brau-meister && docker compose down -v
```

Después borra la carpeta `brau-meister` de tu carpeta personal. Docker sigue instalado.

</details>

## Linux

Para un PC o una Raspberry Pi 4 o 5 con el sistema de 64 bits.

<details>
<summary><b>Descargar e instalar</b></summary>

Se hace una sola vez. Vale para Ubuntu, Debian, Raspberry Pi OS, Fedora, openSUSE, Arch y otros.

1. **Abre la Terminal.** Pulsa `Ctrl` + `Alt` + `T`, o busca «Terminal» en el menú.
2. **Copia esta línea entera, pégala con `Ctrl` + `Mayús` + `V` y pulsa `Intro`:**

```bash
curl -fsSL https://raw.githubusercontent.com/aarenzanaa/brau-meister/main/instalar.sh | sh
```

3. **Contesta a lo que te pregunte.** Para decir que sí, escribe `s` y pulsa `Intro`.

| Si aparece | Qué hacer |
|---|---|
| `[sudo] password` o `contraseña` | La de tu usuario. **No se ve nada mientras escribes: es normal.** |
| ¿Quieres abrirla también desde el móvil…? | Sí, si la quieres ver en el móvil o si ese equipo no tiene pantalla. |

4. **Espera** entre 2 y 15 minutos. Docker se instala solo si no lo tienes. Ha terminado cuando lees:

```
Brau meister está funcionando.
```

</details>

<details>
<summary><b>Entrar</b></summary>

**En el mismo ordenador:** abre el navegador y escribe arriba, donde van las direcciones:

```
http://localhost:8080
```

Guárdala en favoritos. No tiene usuario ni contraseña.

**Desde el móvil u otro ordenador**, en la misma wifi: usa la dirección que salió al final de la instalación, junto a «Desde tu red». Se parece a `http://192.168.1.50:8080`, con otros números. Escríbela con `http://` delante.

</details>

<details>
<summary><b>Arrancar</b></summary>

Al encender el ordenador arranca sola. Si la habías parado tú, pega esto y pulsa `Intro`:

```bash
~/brau-meister/start.sh
```

Cuando diga `Brau meister está en marcha`, ya puedes entrar.

</details>

<details>
<summary><b>Parar</b></summary>

```bash
~/brau-meister/stop.sh
```

Tus datos se conservan. No volverá a arrancar sola hasta que uses `start.sh`.

</details>

<details>
<summary><b>Actualizar</b></summary>

Pega esta línea. Sirve **aunque la instalaras hace tiempo**: no hace falta desinstalar ni descargar nada antes.

```bash
curl -fsSL https://raw.githubusercontent.com/aarenzanaa/brau-meister/main/update.sh | sh
```

**Tus datos no se pierden.** Antes de cambiar nada guarda una copia en la carpeta `copias`, dentro de `brau-meister`. Si la versión nueva no arranca, vuelve a la que tenías.

Ha terminado cuando lees `Brau meister está al día`. Si en el navegador sigues viendo lo de antes, recarga la página.

**¿La instalaste en otra carpeta?** Dile cuál al final, con tu ruta:

```bash
curl -fsSL https://raw.githubusercontent.com/aarenzanaa/brau-meister/main/update.sh | sh -s -- --carpeta /ruta/de/la/carpeta
```

</details>

<details>
<summary><b>Si algo falla</b></summary>

**«curl: command not found».** Falta un programa. En Ubuntu, Debian o Raspberry Pi OS, pega esto y repite la instalación:

```bash
sudo apt update && sudo apt install -y curl
```

**«Este usuario no tiene sudo».** Tu usuario no puede instalar programas. Pide ayuda a quien administra el ordenador, o entra como `root`.

**«Docker está instalado pero no arranca».** Reinicia el ordenador y repite la instalación.

**«Otro programa usa el puerto 8080».** Instálala con otro número y entra después en `http://localhost:8090`:

```bash
curl -fsSL https://raw.githubusercontent.com/aarenzanaa/brau-meister/main/instalar.sh | sh -s -- --puerto 8090
```

**No puedo entrar desde el móvil.** Comprueba que usa la misma wifi, no los datos ni una red de invitados. Si al instalar dijiste que no querías abrirla a tu red, pega esto y al final verás la dirección:

```bash
~/brau-meister/instalar.sh --red
```

**La página no carga.** Arranca otra vez. Si sigue igual, pega esto, copia lo que salga y [abre un aviso](https://github.com/aarenzanaa/brau-meister/issues):

```bash
cd ~/brau-meister && sudo docker compose logs --tail 50
```

</details>

<details>
<summary><b>Desinstalar</b></summary>

Descarga antes una [copia](#guardar-y-recuperar-tus-datos) si quieres conservar tus cervezas. **Esto borra también los datos y no se puede deshacer:**

```bash
cd ~/brau-meister && sudo docker compose down -v
```

Después borra la carpeta `brau-meister` de tu carpeta personal. Docker sigue instalado.

</details>

## Windows

<details>
<summary><b>Instalar en Windows</b></summary>

Instala antes [WSL](https://learn.microsoft.com/es-es/windows/wsl/install), que añade Linux a Windows. Después abre «Ubuntu» desde el menú Inicio y sigue el apartado de [Linux](#linux). Este camino está sin probar.

</details>

## Guardar y recuperar tus datos

Igual en todos los sistemas, desde la propia web.

<details>
<summary><b>Guardar una copia</b></summary>

1. Entra en **Copias e importar**. Está dentro de **Más**.
2. Pulsa **Descargar una copia de todo**.
3. Guarda el archivo en otro sitio: un USB, la nube o tu correo.

</details>

<details>
<summary><b>Recuperar una copia o pasarla a otro ordenador</b></summary>

1. Entra en **Copias e importar**.
2. Elige el archivo de la copia.
3. Pulsa **Sustituir mis datos por…**. Lo que hubiera antes se cambia por lo de la copia.

¿Vienes de la base de datos antigua de Access? Es igual, eligiendo el archivo `Brau meister_bs.mdb`.

</details>

## Importante

No tiene contraseña: si la abres a tu red, cualquiera que esté en ella puede ver y cambiar los datos. **No la publiques en internet.**

## Para quien sabe un poco más

<details>
<summary><b>Opciones, estructura y desarrollo</b></summary>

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

`npm ci`, `npm run typecheck`, `npm test` (cálculo), `npm run listo` y después `npm run test:api` y `npm run test:web` (esta última necesita `npx playwright install chromium`). En cada cambio, GitHub pasa todas y además instala la aplicación desde cero en equipos Intel/AMD y ARM.

Tras cambiar el código, `./instalar.sh` reconstruye los contenedores.

### Licencia

[MIT](LICENSE): puedes usarlo, cambiarlo y compartirlo, sin garantía.

</details>
