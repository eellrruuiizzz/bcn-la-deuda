# PROGRESO — BCN: La Deuda

Estado del desarrollo y decisiones tomadas. Se actualiza al final de cada parte.

## Zona 1 — El centro y el mar (en curso)

Barrios: Ciutat Vella (Raval, Gòtic, Born), Barceloneta y Port Vell.

| Parte | Contenido | Estado |
| --- | --- | --- |
| 1 | Proyecto base, datos reales de OSM, ciudad por chunks, fachadas, mar, cielo y día/noche, coche, cámaras, mando PS4, HUD y minimapa | ✅ Hecha |
| 2 | A pie: Izan con animaciones (andar, correr, saltar, pelear), subir/bajar y robar coches, tráfico con semáforos y peatones/turistas | ✅ Hecha (personajes provisionales) |
| 3 | Policía niveles 1–3 (Guàrdia Urbana y Mossos), persecuciones, multa, arresto y fianza, fama | Pendiente |
| 4 | Dinero: atracos rápidos, armería El Sótano, armas básicas, coberturas | Pendiente |
| 5 | Móvil básico con llamadas habladas (voces IA en castellano), piso franco, dormir con alarma, guardado | Pendiente |
| 6 | Monumentos (Colón, Catedral, Boqueria, Plaça Reial, Hotel Vela, Maremagnum, teleférico), lluvia y tormenta, misiones 2, 3 y 5 | Pendiente |
| 7 | Pulido: efectos del Modo Calle, sonido, rendimiento medido en el portátil objetivo, prueba de punta a punta | Pendiente |

### Parte 1 — qué hay
- **Mapa real 1:1** a partir de OpenStreetMap (API 0.6, 96 teselas): 27.966 edificios con su forma y
  altura (partes del catastro), 6.549 calles con tipo, ancho, sentido y carriles, 1.347 cruces,
  1.968 pasos de cebra, parques, plazas, fuentes, muelles, costa, 13.000 árboles, 6.500 farolas,
  semáforos, bancos, Bicing y bocas de metro. Proyección UTM 31N; el origen es fijo para siempre.
- **Chunks de 200 m** que se cargan y descargan según la distancia; detalle cercano (balcones, árboles,
  farolas) solo a menos de `detailRadius`; colisiones solo cerca. Origen flotante.
- **Fachadas por barrio** (Raval, Gòtic, Born, Barceloneta, Eixample, Poble-sec, moderno, iglesias,
  naves): planta baja con tiendas, persianas metálicas con grafitis, portales; balconeras con
  persianas de librillo; recercados; suciedad; medianeras sin ventanas; **interiores falsos**
  (interior mapping) con luces encendidas al azar de noche. Balcones de forja reales en geometría.
- **Calles**: asfalto, empedrado peatonal, plataforma única, aceras con panot de la flor de Barcelona
  (procedural), bordillos que se cortan en los cruces, marcas viales y pasos de cebra.
- **Mar**: oleaje Gerstner en capas, profundidad real (turquesa en la orilla, oscuro mar adentro),
  espuma en la orilla, reflejo del cielo y destello del sol; dársenas del puerto en calma.
  Playa con pendiente que cruza el nivel del mar en la línea de costa real.
- **Cielo y luz**: sol en su posición real para Barcelona y la fecha real; 48 min por día; paleta por
  altura del sol (amanecer, mediodía, tarde dorada, atardecer, hora azul, noche); calima por altura
  teñida por el sol; nubes; estrellas y luna; sombras ajustadas a texel; mapa de entorno del cielo.
- **Noche**: farolas con charcos de luz, ventanas y escaparates iluminados, luz de ciudad.
- **Postprocesado**: bloom, tone mapping ACES, gradación cálida, viñeteado, grano fino, SMAA.
- **Coche** (Rapier, controlador de vehículos): tracción trasera, derrape con freno de mano, nitro,
  frenada fuerte, marcha atrás, carga aerodinámica y ayuda de estabilidad. 5 modelos procedurales
  con nombres parodia. Prueba sin pantalla: `npx tsx tools/tests/car-sim.ts`.
- **Cámaras**: cerca, media, lejos, primera persona (opcional), cinemática (mantener touchpad), mirar
  atrás; se recuerda la elegida; no atraviesa edificios.
- **Mando de PS4** con el mapa de botones de la GDD y vibración. **Modo Calle** (L3+R3 / Q+E):
  cámara lenta del mundo, más agarre y gradación especial; la barra se llena conduciendo rápido.
- **HUD**: minimapa circular con el plano real, dinero, hora, velocímetro, barra del Modo Calle,
  avisos del móvil ("Dani: Lo siento, bro"). FPS en modo desarrollo.
- **Presets** Bajo/Medio/Alto/Ultra con detección automática de la GPU (Intel integrada → Medio).
- **Publicación**: GitHub Action para GitHub Pages en `.github/workflows/pages.yml` (al hacer push a `main`).

### Decisiones tomadas (Parte 1)
- **WebGL2 en vez de WebGPU por ahora**: el postprocesado y los shaders propios (fachadas, mar, cielo)
  están en GLSL y WebGL2 es lo más estable en gráficos Intel. Pasar a WebGPU (TSL) queda para más adelante.
- **Datos por la API oficial de OSM**: Overpass no responde desde la nube; `tools/fetch-osm.sh`
  descarga por teselas de 0,004° y las divide si son demasiado grandes.
- **Barrios**: polígonos trazados sobre sus calles límite reales (Rambla, Via Laietana, Paral·lel,
  Rondas, Pg. de Colom) en `tools/build-osm.ts`.
- **Coches procedurales** hasta tener modelos GLB realistas con licencia libre.
- **Bordillos**: la calzada se dibuja a nivel y un bordillo de 15 cm con rampa de acera da el escalón
  visual; la física es plana (sin coste).
- **Parámetro `?hora=`** solo para pruebas y capturas; en el juego no existe ajuste de hora (GDD).

### Problemas conocidos / pendientes
- **Montjuïc sale plano**: falta el relieve real (modelo de elevación del ICGC). Es de la Zona 4, pero
  se ve desde el puerto.
- Las fachadas aún no tienen relieve real (cornisas, molduras); los edificios famosos no están modelados.
- Coches procedurales mejorables (falta interior visible, daños).
- Rendimiento solo medido en software (sin GPU) en la nube (2 FPS reales, sin valor): hay que medirlo en el portátil objetivo.
- El push a GitHub falla con 403: falta dar acceso a la app de Claude al repositorio.

### Parte 2 — qué hay
- **Izan a pie**: controlador de personaje de Rapier (cápsula) que choca con edificios y coches y sube
  bordillos; andar, correr (con aguante), saltar y pegar (puñetazo procedural con el brazo derecho).
  Cámara a pie sobre el hombro, libre con ratón o joystick derecho, con sus propios modos
  (cerca/media/lejos/primera persona) recordados por separado.
- **Empieza a pie** en la acera, con un coche aparcado al lado (GDD: robar un coche en el primer minuto).
- **Subir/bajar** (F / △): al coche aparcado o a cualquier coche del tráfico. Si tiene conductor, se le
  saca y huye corriendo. Se baja por la puerta del conductor. Máximo 4 coches con física aparcados.
- **Tráfico**: grafo de calles real (2.000+ cruces) con sentidos únicos reales; los coches van por su
  carril por la derecha, prefieren seguir recto, frenan en curvas, guardan distancia, frenan ante
  peatones y ante Izan, y paran en los semáforos. Los **semáforos** son los reales de OSM, asociados
  a su cruce, con ciclo de dos fases y bombillas que se encienden (rojo/ámbar/verde). Si embistes
  un coche, queda siniestrado y se le puede empujar. Faros encendidos de noche.
- **Peatones y turistas** por aceras y calles peatonales: los turistas van en grupo, con ropa de
  colores y algunos con palo de selfie. Huyen si te les echas encima con el coche, caen si los
  atropellas o les pegas, y se levantan para salir corriendo; los de alrededor se asustan.
- Densidad según el preset (Medio: 22 coches y 28 peatones; Alto/Ultra hasta 30 y 40, como dice la GDD).
- **Pruebas**: `node tools/tests/play-test.mjs` (anda, corre, sube, conduce, baja y roba un coche, en
  tiempo de juego con `?paso=fijo`) y `npx tsx tools/tests/car-sim.ts`.

### Decisiones tomadas (Parte 2)
- **Personaje provisional**: el maniquí "Xbot" de los ejemplos de three.js (animaciones de Mixamo),
  teñido para Izan (chándal oscuro), peatones y turistas. Hay que sustituirlo por modelos realistas
  (Izan con chándal y cadena, gente variada). Kenney y Quaternius no son accesibles desde la nube.
- **Coches del tráfico cinemáticos** (siguen su carril sin simular ruedas) y pasan a dinámicos al
  chocar: barato y suficiente para 30 coches.
- El **contador de FPS** mide tiempo real; en desarrollo muestra también el coste de la lógica del
  juego (unos 2–6 ms por fotograma en la nube, sin contar el render).

### Añadido tras la Parte 2 (lo que faltaba)
- **Sonido** (Web Audio, `src/audio/Audio.ts`): motor sintetizado con marchas simuladas, chirrido de
  ruedas al derrapar, viento a alta velocidad, bocina (H / ◯), golpes metálicos en los choques,
  pasos, rumor de tráfico según los coches cercanos, olas según la distancia real al mar, pájaros de
  día y vibración del móvil. Sonido posicional en 3D para bocinas, golpes y voces.
- **Voces con IA local (Piper)**: 89 frases en castellano con cuatro voces de peatón (hombre, hombre 2,
  mujer, mayor), Izan, conductores enfadados, vendedor de playa y turistas en inglés con subtítulos en
  castellano. Suenan al atropellar, pegar, asustar o robar un coche, cuando un conductor choca o pita,
  cerca de turistas y en la playa. Se regeneran con `python3 tools/make-voices.py` desde
  `src/audio/lines.json` (modelos en `tools/cache/voices`, no se suben al repositorio).
- **Motos de reparto, bicis de alquiler y patinetes** circulando con conductor: las motos por la calzada
  respetando semáforos; bicis y patinetes por los carriles bici reales de OSM (los patinetes se
  saltan algún rojo). Se inclinan en las curvas; si los atropellas, el conductor sale despedido.
- **Personajes**: la mitad de los peatones usan ahora "Michelle" (modelo Mixamo con texturas de ropa
  reales) con las animaciones del maniquí reasignadas hueso a hueso. Arreglado un fallo de fondo:
  los nombres de los huesos venían sin ':' y las poses procedurales (puñetazo, conductores) no se
  aplicaban. Nueva pose de salto de Izan.
- **Prueba de rendimiento** `?bench`: recorrido fijo de 40 s y recuadro con FPS medio y 1 % más bajo,
  para medirlo en el portátil objetivo.

### Sigue pendiente
- **Izan y los hombres siguen siendo el maniquí teñido**: no hay un modelo masculino realista libre
  accesible desde la nube. Si tienes uno (GLB de Mixamo, Ready Player Me…), súbelo a `public/models/`.
- Animaciones reales de puñetazo, caída y subir al coche (ahora son procedurales o instantáneas).
- Radio con emisoras (GDD: "en el primer minuto suena la radio") — Fase de sonido y radio.
- Medir el rendimiento real en el portátil con `?bench`.

### Optimización tras la primera medida en el portátil objetivo
Primera prueba `?bench` del usuario (HP OmniBook 3, Intel integrada, Medio, 1536×960): **35,3 FPS de
media y 19,9 en el 1 % peor**, con 4 ms de lógica. Objetivo de la GDD: 60 FPS y nunca menos de 30.
Cambios (medidos en la nube con las mismas vistas; el recuento no depende de la máquina):
- **Llamadas de dibujo: ~1.330 → ~400 por fotograma (−70 %)**: coches del tráfico fusionados en 7 mallas
  (antes ~30 piezas cada uno), calles detalladas solo en los chunks cercanos (`roadRadius`), radio de
  ciudad en Medio de 900 a 750 m.
- **Triángulos: ~3,9 M → ~0,9 M (−76 %)**: peatones y conductores con mallas simplificadas
  (`tools/simplify-models.ts`: maniquí 49k → 11k, Michelle 28k → 8k), sin sombra a más de 28 m y
  ocultos a más de 120 m; bombillas de semáforo de 80 a 8 triángulos; suelo plano con un solo rectángulo.
- **Sombras más baratas en Medio**: balcones, farolas y mobiliario no proyectan sombra (los árboles sí).
- **Fachadas lejanas** (más de 90 m) sin interior falso.
- **Bloom a media resolución** en Medio/Bajo.
- **Sin tirones al moverse**: los chunks se descargan y su geometría se genera en dos hilos en segundo
  plano (Web Workers, `src/world/chunkWorker.ts`); el hilo principal solo monta las mallas (≤ 4 ms).
- **Resolución dinámica** (Bajo/Medio/Alto): si el fotograma pasa de 18 ms baja la resolución interna
  (hasta el 60 %) y la recupera cuando hay margen. Se desactiva con `?sinadaptar`.
- `?bench` muestra ahora también la resolución final, las llamadas y triángulos medios y el peor
  fotograma de lógica.

## Capturas
`capturas/zona1-parte1/`: salida al atardecer (Pg. de Colom), Raval a mediodía, Barceloneta de noche,
vista aérea del Port Vell, playa al atardecer y a mediodía.
`capturas/zona1-parte2/`: Izan a pie junto al coche, tráfico en la rotonda de Colón, turistas, tráfico de noche.
`capturas/zona1-extra/`: peatona realista, moto de reparto, bici, patinete y recuadro de la prueba de rendimiento.
