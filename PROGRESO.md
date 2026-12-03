# PROGRESO — BCN: La Deuda

Estado del desarrollo y decisiones tomadas. Se actualiza al final de cada parte.

## Zona 1 — El centro y el mar (en curso)

Barrios: Ciutat Vella (Raval, Gòtic, Born), Barceloneta y Port Vell.

| Parte | Contenido | Estado |
| --- | --- | --- |
| 1 | Proyecto base, datos reales de OSM, ciudad por chunks, fachadas, mar, cielo y día/noche, coche, cámaras, mando PS4, HUD y minimapa | ✅ Hecha |
| 2 | A pie: Izan con animaciones (andar, correr, saltar, pelear), subir/bajar y robar coches, tráfico con semáforos y peatones/turistas | Pendiente |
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
- Rendimiento solo medido en software (sin GPU) en la nube: hay que medirlo en el portátil objetivo.
- El push a GitHub falla con 403: falta dar acceso a la app de Claude al repositorio.

## Capturas
`capturas/zona1-parte1/`: salida al atardecer (Pg. de Colom), Raval a mediodía, Barceloneta de noche,
vista aérea del Port Vell, playa al atardecer y a mediodía.
