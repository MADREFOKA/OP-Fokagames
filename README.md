# OP-Fokagames

Juegos de One Piece para directos y podcasts. Una app de Windows con:

- **Panel** para el presentador, en el PC o en una tablet de la misma wifi (con QR y PIN).
- **Overlay para OBS**: una fuente de navegador transparente que va encima de las cámaras.
- **Datos de OPBD** (personajes, barcos, islas, sagas, arcos…) sin llevar ninguna contraseña dentro de la app.

## Usarla

1. Descarga el instalador de [Releases](https://github.com/MADREFOKA/OP-Fokagames/releases/latest) y ábrelo. Mientras no esté firmado, Windows puede avisar con SmartScreen: «Más información» → «Ejecutar de todas formas». Solo hace falta una vez: las versiones nuevas se instalan desde la app (Inicio → App → «Buscar actualización»).
2. En OBS: **Fuente de navegador** → URL `http://127.0.0.1:4800/overlay`, ancho 1920, alto 1080. Ponla encima de las cámaras.
3. Tablet: en el panel, **Inicio → Tablet**, escanea el QR (misma wifi). Si Windows pregunta por el firewall, permite «Redes privadas».

## Cómo está hecha

```
src/shared/   Lógica sin dependencias: tipos de datos, protocolo, buscador y cada juego (funciones puras)
src/main/     Núcleo (Node/Electron): motor de estado, servidor local http + WebSocket, configuración, datos
src/web/      Pantallas (React): panel, overlay de OBS y jugar (móviles)
scripts/      Compilación y generador de datos.json
web-publica/  Lo que se publica en GitHub Pages junto a datos.json
```

- El **núcleo es la única fuente de verdad**: guarda el estado de todos los juegos y aplica las acciones con
  funciones puras. Cada pantalla recibe su vista: **control** (panel y tablet, con respuestas) o **pública**
  (OBS, nunca lleva nada secreto). Si se recarga una pantalla, recupera la partida al instante; si se cierra la
  app, la partida se guarda en `partida.json`.
- Un juego es un módulo con `inicial`, `aplicar`, `control` y `publica` (`src/shared/juego.ts`).

## Chat de Twitch y Kick

En el panel, **Chat**:

- **Twitch**: «Conectar Twitch» enseña un código; ábrelo en Twitch con la cuenta del canal y confírmalo. La sesión
  se guarda cifrada (Windows) y la app se reconecta sola al abrirse. Lee el chat por EventSub y da timeouts con la
  API de Twitch (permisos `user:read:chat`, `user:write:chat`, `moderator:manage:banned_users`).
- **Kick**: escribe el nombre del canal. Solo lectura (el WebSocket que usa kick.com); los timeouts, a mano.
- **Simulador**: mensajes de prueba sin estar en directo.

Las votaciones cuentan **un voto por persona** (vale el último) y separan Twitch y Kick. Los sorteos apuntan a cada
persona una vez.

## Datos de OPBD

`scripts/generar-datos.mjs` lee OPBD con un rol de **solo lectura** y escribe `datos/datos.json`. Lo ejecuta
GitHub Actions («Datos de OPBD») cada noche y lo publica en GitHub Pages; la app lo descarga al arrancar, lo
guarda en caché y lleva una copia dentro del instalador.

Hace falta, una vez:

1. Crear el rol `opfokagames_lectura` en Neon (SQL en el plan del proyecto).
2. En GitHub → Settings → Secrets and variables → Actions: secreto `DATABASE_URL` con su cadena de conexión.
3. En GitHub → Settings → Pages: «Source» = **GitHub Actions**.

## Desarrollo

```bash
npm install
npm run servidor     # el núcleo sin Electron: abre http://127.0.0.1:4800/panel en el navegador
npm run dev          # la app con Electron
npm test             # pruebas
npm run typecheck
npm run dist         # instalador de Windows (en Windows)
```

Cada cambio subido a GitHub compila el instalador («Instalador de Windows» en Actions, artefacto `instalador`).
Al crear una etiqueta `vX.Y.Z` se publica además en Releases.

## Publicar una versión

Sube `version` en `package.json` (p. ej. `0.3.0`) y fusiona en `main`. El workflow «Instalador de Windows» ve que
no hay release `v0.3.0`, la crea con el instalador y `latest.yml`, y las apps instaladas la encuentran solas.

## Licencia y firma

Windows code signing: free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org) (pending approval; until then the installer is unsigned).


[MIT](LICENSE). Política de firma de código: [CODE_SIGNING.md](CODE_SIGNING.md).
