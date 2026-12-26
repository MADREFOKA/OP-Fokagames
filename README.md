# OP-Fokagames

Juegos de One Piece para directos. Una app de Windows con:

- **Panel** para el presentador, en el PC o en una tablet de la misma wifi (con QR y PIN).
- **Overlay para OBS**: una fuente de navegador transparente que va encima de las cámaras.
- **Datos de OPBD** (personajes, barcos, islas, sagas, arcos…).

## Usarla

1. Descarga el instalador de [Releases](https://github.com/MADREFOKA/OP-Fokagames/releases/latest) y ábrelo. Windows puede avisar con SmartScreen al no ser una versión real: «Más información» → «Ejecutar de todas formas». Las versiones nuevas se instalan desde la app (Inicio → App → «Buscar actualización»).
2. En OBS: **Fuente de navegador** → URL, ancho 1920, alto 1080. Ponla encima de las cámaras.
3. Tablet: en el panel, **Inicio → Tablet**, escanea el QR. Si Windows pregunta por el firewall, permite «Redes privadas».

## Cómo está hecha

```
src/shared/   Lógica sin dependencias:
src/main/     Núcleo:
src/web/      Pantallas: panel, overlay de OBS y jugar
scripts/      Compilación y generador de datos.json
web-publica/  
```

## Chat de Twitch y Kick

En el panel, **Chat**:

- **Twitch**: «Conectar Twitch» enseña un código; ábrelo en Twitch con la cuenta del canal y confírmalo. La sesión
  se guarda cifrada (Windows) y la app se reconecta sola al abrirse. Lee el chat por EventSub y da timeouts con la
  API de Twitch (permisos `user:read:chat`, `user:write:chat`, `moderator:manage:banned_users`).
- **Kick**: escribe el nombre del canal. Solo lectura; los timeouts, a mano.
- **Simulador**: mensajes de prueba sin estar en directo.

Las votaciones cuentan **un voto por persona** y separan Twitch y Kick. Los sorteos apuntan a cada
persona una vez.

## Datos de OPBD

`scripts/generar-datos.mjs` lee OPBD y escribe `datos/datos.json`. La app lo descarga al arrancar, lo guarda en caché y lleva una copia dentro del instalador.
