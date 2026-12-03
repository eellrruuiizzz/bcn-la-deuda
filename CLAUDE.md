# BCN: La Deuda — guía para Claude Code

Lee siempre **GDD.md** (diseño completo) y **PROGRESO.md** (estado y decisiones) antes de trabajar.

## Reglas
- Se trabaja por ZONAS (sección "Plan por zonas" de GDD.md). Solo la zona que pida el usuario.
- Requisito nº 1: 60 FPS en preset Medio en un portátil con gráficos Intel integrados (Core 5 120U).
- Todo en castellano (textos, diálogos, comentarios). Marcas: siempre nombres parodia.
- Drogas: solo mecánicas abstractas ("mercancía").
- Antes de dar algo por terminado: `npm run typecheck`, `npm run build`, capturas con
  `node tools/screenshots.mjs` comparadas con `referencias/`, y sin errores en consola.
- Commit al final de cada parte con mensaje claro.

## Estructura
- `tools/` — datos: `fetch-osm.sh` (descarga OpenStreetMap por teselas, API 0.6),
  `build-osm.ts` (`npm run data`: genera `public/data/zone1/`), `screenshots.mjs` (capturas Playwright).
- `src/core` — bucle (`Game.ts`), reloj (48 min/día), entrada (teclado + mando PS4), presets, físicas.
- `src/render` — renderizador y postprocesado, atmósfera (niebla/calima parcheada en los shaders),
  cielo, mar, texturas.
- `src/world` — chunks de ciudad: terreno, edificios (`buildings.ts` + shader `facade.ts`), calles
  (`roads.ts`), mobiliario/vegetación (`props.ts`), materiales.
- `src/vehicles`, `src/player`, `src/ui` — coche, cámara, HUD y minimapa.

## Coordenadas
UTM 31N real, escala 1:1. `x = este − 430000`, `z = −(norte − 4580000)`, `y` = altura sobre el mar.
Chunks de 200 m. Origen flotante: todo lo del mundo cuelga de `world.root` (que se desplaza);
usa `world.toRender()` para pasar a coordenadas de render.

## Parámetros de URL útiles (desarrollo y capturas)
`?auto` entra directo · `&dev` muestra FPS · `&preset=bajo|medio|alto|ultra` · `&hora=17.5`
(congela la hora; solo para pruebas, en el juego no hay ajuste de hora) · `&x=…&z=…&h=…` posición
y rumbo · `&coche` empieza conduciendo · `&cam=free&y=…&yaw=…&pitch=…` cámara libre ·
`&paso=fijo` cada fotograma avanza 1/30 s (pruebas en la nube, que va a ~2 FPS sin GPU).

## Pruebas
`node tools/tests/play-test.mjs` (jugable automática) · `npx tsx tools/tests/car-sim.ts` (física del coche).
`window.__game` da acceso al juego desde Playwright.
