# BCN: La Deuda — Prompt maestro del juego

Dec 2, 2026 · @Kevin Ruiz

**Instrucción para Claude Code:** si este documento te llega pegado en el chat, guárdalo entero y sin cambios como GDD.md en la raíz del repositorio. Crea la carpeta referencias/ y descarga en ella las 3 imágenes de la sección «Imágenes de referencia», con los nombres que pone ahí. Si ya existía un GDD.md, sustitúyelo por este. Si el juego ya está empezado (existe PROGRESO.md), no empieces de cero: dime qué ha cambiado y qué falta por hacer, y espera mis instrucciones. Si el proyecto está vacío, sigue el Prompt maestro del final.

## Cómo usar este documento

Este documento es el diseño completo del juego y el prompt que se le da a Claude Code. Se trabaja en la nube, sin instalar nada pesado en el portátil.

**Atajo recomendado:** haz los pasos 1 y 2, y en vez del paso 3 exporta este documento como Markdown (pulsa el nombre del documento, arriba, y luego Export > Markdown). Ábrelo con el Bloc de notas, cópialo entero y pégalo como primer mensaje en Claude Code. Él solo se guarda el GDD.md, descarga las imágenes y empieza la Fase 1. Si te dice que no puede descargar las imágenes, súbelas tú como explica el paso 3.

1. Crea una cuenta gratis en GitHub y un repositorio vacío llamado `bcn-la-deuda`.
2. Abre Claude Code en la web (claude.ai/code) y conéctalo a ese repositorio.
3. Descarga este documento como Markdown y súbelo al repositorio con el nombre GDD.md (en GitHub: Add file > Upload files). Haz lo mismo con las 3 imágenes de referencia: guárdalas en una carpeta de tu PC llamada referencias y arrastra la carpeta entera a esa pantalla. Después copia el **Prompt maestro** del final y pégalo en Claude Code: le dice que lea GDD.md siempre.
4. Pide las fases de una en una: "Haz la Fase 1". Al terminar, prueba el juego en el enlace y pasa a la siguiente.
5. Si algo falla, dile qué ves exactamente ("el coche atraviesa los edificios") en vez de "no funciona".

Regla de oro: una fase por sesión. Pedirlo todo de golpe da un juego roto.

**Cuando este documento cambie:** vuelve a exportarlo y pégaselo entero a Claude Code, igual que la primera vez. Sustituye su GDD.md y te dice qué ha cambiado, sin empezar de cero.

## Visión del juego

**BCN: La Deuda** es un mundo abierto en tercera persona ambientado en la Barcelona real, a tamaño real (escala 1:1), con multijugador para jugar con amigos. Se juega desde el navegador, sin instalar nada.

**Frase de venta:** "Te deben 40.000 €. Para cobrarlos tendrás que convertirte en lo que la ciudad siempre pensó que eras."

**Tono:** crimen callejero con humor, como GTA. Ritmo rápido, personajes exagerados, radio con locutores en castellano, sátira de la Barcelona turística.

**Cuatro pilares** (todo lo que se añada debe reforzar uno):

1. **La ciudad es el personaje.** Barrios distintos de verdad: callejones del Raval, el puerto, las avenidas del Eixample, la montaña de Montjuïc.
2. **De la calle al ático.** Empiezas en un piso compartido en Nou Barris y acabas con ático en Diagonal Mar, yate y discoteca propia.
3. **La policía tiene capas.** Guàrdia Urbana para lo pequeño, Mossos cuando se pone serio, el GEI cuando ya no hay vuelta atrás.
4. **Mejor con los colegas.** Todo lo importante se puede hacer en grupo: golpes, carreras y negocios compartidos.

**Estilo visual:** realista, con GTA V como referencia de calidad. Materiales PBR (asfalto mojado, cristal, metal de coche con reflejos), cielo HDR con atardeceres mediterráneos, niebla atmosférica, luces de ciudad de noche y efectos de cámara de cine. Modo Ultra para PCs potentes y modo Medio para portátiles.

**Nota:** la droga y el narcotráfico son mecánicas de juego abstractas ("mercancía", rutas, territorios, precios), como en GTA. Nada de procesos reales.

## Historia

Izan entra en la Familia del Port para cobrar una deuda y descubre que el que tiene su dinero es el jefe que le ha dado trabajo.

### Personajes

| Personaje | Quién es | Papel en la historia |
| --- | --- | --- |
| **Izan "Ize" Romero** (20) | Chaval de Trinitat Vella (Nou Barris). Chándal, cadena, labia infinita. La Guàrdia Urbana le conoce por su nombre. | Protagonista. Quiere sus 40.000 € y salir del barrio. |
| **Dani "el Flaco" Ferrer** (21) | Su mejor amigo desde el colegio. | Hicieron juntos un golpe a una joyería de Passeig de Gràcia. Dani desapareció con todo el botín. |
| **Ramón Castells, "El Capi"** (58) | Exestibador. Lleva una marisquería en la Barceloneta como tapadera. | Jefe de la Familia del Port. Controla lo que entra por el puerto. |
| **Nerea Soler** (29) | La cabeza de la banda: números, contactos, abogados. | Mano derecha del Capi. Aliada de Izan… o no. |
| **"Toni Turbo"** (24) | Mecánico y piloto del taller de la banda en Zona Franca. | Colega cómico. Desbloquea tuneo y carreras. |
| **Inspector Jordi Vidal** | Mossos d'Esquadra, unidad antidroga. | El policía corrupto. Persigue a Izan mientras cobra de los rivales. |
| **Los Halcones** | Banda callejera de Badalona. | Rivales directos por las calles y el puerto. |
| **Grupo Sotavento** | Empresarios de discotecas de Castelldefels y Sitges. | Los rivales de traje: blanquean y quieren el puerto. |

### El giro

Dani no huyó con el dinero. El Capi le pilló, se quedó el botín y le tiene escondido trabajando para pagar una "deuda". El Capi contrató a Izan sabiendo quién era, para tenerle controlado.

### Acto 1 — La calle (Nou Barris, Raval, Barceloneta)

1. **Cobrar a lo bruto.** Tutorial: andar, correr, pelear, robar tu primer coche.
2. **La marisquería.** Conoces al Capi. Para entrar en la banda: hacer una entrega por el Raval sin que te pare la Urbana.
3. **Paseo por la playa.** Persecución en moto por el paseo marítimo. Primeras estrellas de policía.
4. **Toni Turbo.** Robar un deportivo en Pedralbes y llevarlo al taller. Desbloquea el tuneo.
5. **Halcones en el puerto.** Primer tiroteo: defender un contenedor en el puerto. Desbloquea armas.
6. **El primer negocio.** Montas tu primer punto de venta. Empieza el sistema de narcotráfico.

### Acto 2 — El ascenso (Eixample, Gràcia, Montjuïc, costa)

7. **Noche en el Port Olímpic.** Misión de fiesta: entrar en la discoteca de Sotavento y robar su lista de contactos.
8. **Carrera en Montjuïc.** Carrera ilegal nocturna por el circuito de la montaña.
9. **El soplo.** Nerea te avisa de una redada de los Mossos. Hay que sacar la mercancía antes que llegue Vidal.
10. **Atraco al furgón.** Golpe a un furgón blindado en la Ronda de Dalt. Pensada para cooperativo.
11. **El yate.** Recoger un envío en alta mar con una lancha y volver burlando a la Guardia Civil.
12. **El ático.** Compras tu primer lujo grande. Fiesta en casa.
13. **La pista.** Un tatuaje en una foto: Dani está vivo y trabaja para alguien de la Familia.

### Acto 3 — La deuda (todo el mapa)

14. **Encontrar a Dani.** Infiltrarte en el almacén del Capi en Zona Franca. Dani te cuenta la verdad.
15. **Doble juego.** Vidal te pilla y te obliga a ser su chivato. Tienes que mentir a todos.
16. **La guerra del puerto.** Halcones y Sotavento atacan a la vez. Batalla por el puerto.
17. **El gran golpe.** Robar la caja fuerte del Capi bajo la marisquería durante la Mercè, con la ciudad llena de gente y policía.
18. **Final (eliges tú):**
    - **Lealtad:** salvas al Capi y le entregas a Dani. Te quedas rico pero solo.
    - **Hermandad:** con Dani y Nerea derrocas al Capi y te quedas con la Familia. Final bueno.
    - **Chivato:** entregas a todos a Vidal. Sales libre, pero Vidal se queda la ciudad. Final malo.

Después del final, el mundo abierto sigue: negocios, carreras, golpes con amigos y misiones secundarias.

## Mapa

**Barcelona real, calle por calle.** El mapa se genera con datos reales de OpenStreetMap: las mismas calles, cruces, rotondas, sentidos de circulación, parques, plazas y la forma y altura de cada edificio. Si vas por una calle en la vida real, en el juego está igual. Escala 1:1: las distancias son las reales. De la Sagrada Família al Camp Nou hay unos 5 km en línea recta, igual que en la vida real.

Se construye por zonas reales, empezando por el centro y ampliando: primero Ciutat Vella, Eixample, Barceloneta y Montjuïc (unos 12 km²), después Gràcia, Sant Martí y Diagonal Mar, y al final Nou Barris, Pedralbes, Tibidabo, Zona Franca y Badalona. La forma viene de los datos; el aspecto (fachadas, balcones, aceras con panot) lo pone el juego según el barrio, para que el Eixample parezca Eixample y el Gòtic parezca Gòtic. Los monumentos se modelan a mano con detalle.

**Coordenadas reales desde el primer día:** todo el mapa usa la misma proyección del mundo real (por ejemplo UTM 31N). Cada zona nueva aparece exactamente donde está en la realidad, así que las distancias entre barrios y monumentos siempre son las de verdad. Como el mapa es enorme, el juego usa origen flotante (floating origin) para que nada tiemble lejos del centro.

| Zona | Qué la hace distinta | Qué hay para hacer | Se abre en |
| --- | --- | --- | --- |
| **Nou Barris** | Bloques de pisos, cuestas, el barrio de Izan | Piso inicial, primeras misiones, gimnasio | Acto 1 |
| **El Raval y el Gòtic** | Callejones estrechos donde los coches no caben, turistas | Puntos de venta, persecuciones a pie, tiendas de ropa | Acto 1 |
| **Barceloneta y el Puerto** | Playa, paseo marítimo, grúas y contenedores | Marisquería del Capi, puerto de mercancía, lanchas | Acto 1 |
| **Zona Franca** | Polígonos, naves, camiones | Taller de Toni Turbo, almacenes, carreras de drift | Acto 1 |
| **Eixample** | Cuadrícula de avenidas, chaflanes, tiendas de lujo | Concesionarios, joyerías, la Sagrada Família | Acto 2 |
| **Gràcia** | Plazas, ambiente joven, fiestas de calle | Bares, fiestas de Gràcia en agosto, ropa urbana | Acto 2 |
| **Montjuïc** | Montaña con curvas, circuito, vistas | Carreras ilegales, raves, mirador | Acto 2 |
| **Port Olímpic y Diagonal Mar** | Torres, discotecas, áticos | Discotecas, áticos, puerto de yates | Acto 2 |
| **Pedralbes y Tibidabo** | Mansiones, carretera de montaña, parque de atracciones | Coches de lujo para robar, villa final, ruta de montaña | Acto 2 |
| **Badalona y la costa** | Territorio de los Halcones, playas, autopista | Guerra de bandas, fiestas en la playa, salida a Castelldefels | Acto 3 |

**Para moverse:** coche, moto, patinete eléctrico, metro (paradas que te teletransportan entre zonas) y lancha por la costa. Las rondas (Ronda de Dalt y Litoral) rodean la ciudad para ir rápido.

### Rondas, túneles y relieve

Las carreteras van a varios niveles, como en la realidad: túneles de las Rondas, puentes y pasos elevados.

- **Datos:** OpenStreetMap marca qué tramos van en túnel, en puente, en trinchera o cubiertos, y qué vía pasa por encima de cuál (tunnel, bridge, layer, cutting, covered).
- **Relieve real:** un modelo de elevación gratuito (por ejemplo el del ICGC) da las cuestas de verdad: de Collserola al mar, Montjuïc, el Carmel y el Tibidabo.
- **Rondas:** la Litoral y la de Dalt con sus tramos hundidos y tapados, salidas e incorporaciones.
- **Túneles y nudos:** la Rovira (bajo los Búnkers del Carmel), Glòries y el Nus de la Trinitat, al lado del barrio de Izan.
- **Dentro:** luces que pasan por encima, ventiladores, señales de emergencia y el motor con eco. El helicóptero de la policía te pierde de vista.
- **Límite:** los datos no dicen cómo es cada túnel por dentro; lo construye el juego, muy parecido pero no milimétrico.

### Puntos de interés

Cada uno con modelo detallado, en su sitio real, y algo que hacer allí.

| Lugar | Zona | Qué se hace |
| --- | --- | --- |
| Sagrada Família | Eixample | Monumento principal, turistas, misión de carteristas |
| Casa Batlló y La Pedrera | Passeig de Gràcia | Tiendas de lujo, golpe a la joyería |
| Plaça de Catalunya y las Ramblas | Centro | Metro, carteristas, persecuciones a pie |
| Mercat de la Boqueria | Ramblas | Puntos de venta, misión de entrega |
| Catedral y Barri Gòtic | Ciutat Vella | Callejones para perder a la policía |
| Arc de Triomf y Parc de la Ciutadella | Ciutat Vella | Paseo, carreras a pie, encuentros con contactos |
| Port Vell, Maremagnum y estatua de Colón | Puerto | Lanchas, puerto de mercancía, teleférico |
| Hotel Vela (W) | Barceloneta | Fiesta en la azotea, misión final de Sotavento |
| Playas de Barceloneta y Bogatell | Litoral | Chiringuitos, fiestas en la playa, motos de agua |
| Torres Mapfre y Port Olímpic | Litoral | Discotecas, yates, ático |
| Torre Glòries | Sant Martí | Mirador, salto en paracaídas |
| Font Màgica, MNAC y Plaça d'Espanya | Montjuïc | Espectáculo de agua de noche, persecuciones en las escaleras |
| Castell y circuito de Montjuïc | Montjuïc | Carreras ilegales, mirador del puerto |
| Park Güell y Búnkers del Carmel | Gràcia / Horta | Miradores, quedadas, atardeceres |
| Estadio del Club | Les Corts | Día de partido, tráfico y aficionados |
| Tibidabo | Collserola | Carretera de montaña, parque de atracciones, villa final |
| Estació de Sants y Mercat de Sant Antoni | Sants / Sant Antoni | Trenes, persecuciones, mercado dominical |

### El mar

El mar tiene que ser de lo mejor del juego, porque Barcelona vive mirando al mar.

- Oleaje real con varias capas de olas que se mueven distinto (Gerstner o FFT), más fuerte con tormenta.
- Color que cambia con la profundidad: turquesa transparente en la orilla, azul oscuro mar adentro, y se ve la arena del fondo cerca de la playa.
- Reflejo del cielo y del sol con destellos, y reflejo de las luces de la ciudad de noche.
- Espuma donde rompen las olas, en las rocas de los espigones y detrás de las lanchas.
- Las lanchas y motos de agua cabecean con las olas y salpican.
- Arena mojada más oscura en la orilla y sonido de olas que cambia según lo cerca que estés.

### Fachadas reales

El objetivo es que cada edificio se parezca lo máximo posible a su fachada real y actual. Se combinan dos fuentes:

1. **Datos abiertos:** OpenStreetMap y el Institut Cartogràfic de Catalunya para la forma, altura y tipo de tejado de cada edificio, y el color y material de fachada cuando esté etiquetado.
2. **Modelado propio:** fachadas detalladas por tipo de edificio y barrio, con colores y materiales fieles a la zona. Las calles principales (Passeig de Gràcia, Ramblas, Diagonal, Via Laietana, Gran Via) y los edificios famosos se modelan uno a uno, iguales al real.

No se usa nada de Google: todo el mapa, el 3D y el GPS son propios del juego.

### Estadio del Club

El estadio en Les Corts, en su posición real, con el aspecto actual tras la reforma. Detallado por fuera y por dentro: gradas, césped, palcos, vestuarios, túnel de salida, tienda y aparcamientos. Se puede entrar. En día de partido: gradas llenas, cánticos, aficionados por las calles de alrededor y tráfico cortado. Sin nombres ni escudos reales.

### Transporte público

- **Metro:** las líneas reales con sus colores y estaciones en su sitio. Bocas de metro en la calle con su cartel, estaciones bajo tierra con andenes, y trenes que circulan. Puedes viajar sentado (viaje rápido con el trayecto visto desde el vagón) o escapar de la policía por los túneles.
- **Trenes:** Rodalies y Ferrocarrils por sus vías reales, con Sants, Plaça de Catalunya y Passeig de Gràcia como estaciones grandes.
- **Autobuses:** rojos urbanos por sus rutas, con paradas reales y marquesinas. Se puede subir de pasajero o robar uno.
- **Taxis:** amarillos y negros. Pulsar un botón para llamar uno, elegir destino y saltarte el trayecto pagando. También hay trabajo de taxista.
- **Bicis y patinetes** de alquiler en sus estaciones.

### Mapa y GPS

**Mapa del menú tipo GTA VI:**

- Zoom suave desde toda la ciudad hasta ver cada calle con su nombre.
- Cambio entre vista 2D (plano de calles) y vista 3D (la ciudad real en 3D que se puede girar e inclinar).
- Filtros: tiendas, talleres, armerías, misiones, negocios, metro, puntos de interés, amigos en multijugador.
- Buscador por nombre de calle o sitio ("Carrer d'Aragó 200", "Sagrada Família").
- Marcar destino tocando el mapa.

**GPS propio, la app "Ruta" del móvil (diseño original del juego, sin marcas reales):**

- Ruta dibujada en el minimapa y sobre la propia carretera, respetando sentidos y giros reales.
- Indicaciones por voz en castellano: "En 200 metros, gira a la derecha por el Carrer d'Aragó".
- Flecha de carriles en las rondas y tiempo y distancia hasta el destino.
- Recalcula al instante si te sales de la ruta.
- Modo a pie y modo transporte público ("Coge la L3 en Drassanes").

## Sistemas del juego

### Policía: 5 niveles de búsqueda

La policía de Barcelona es la Guàrdia Urbana (la Local). Por encima están los Mossos d'Esquadra. Cada nivel cambia quién viene y cómo.

| Nivel | Quién te persigue | Qué lo provoca | Cómo escapar |
| --- | --- | --- | --- |
| 1 | Guàrdia Urbana a pie o en moto | Saltarte un semáforo delante de ellos, peleas, robar un coche | Perderles de vista 20 s. Si te pillan: multa |
| 2 | Guàrdia Urbana en coches | Atropellos, choques, robos con testigos | Romper la línea de visión y esconderte |
| 3 | Mossos en patrulla, controles en las rondas | Disparos, atacar a un agente | Cambiar de coche, ir al taller a pintar |
| 4 | Mossos de la BRIMO en furgones, helicóptero | Matar agentes, golpes grandes | Metro, túneles, puerto o lancha |
| 5 | GEI (unidad de élite), bloqueos de calles | Caos total | Casi imposible: sobrevivir hasta perderles o rendirte |

Extras: la **fama** del protagonista sube con los delitos y hace que te reconozcan antes. En misiones de puerto y alta mar aparece la Guardia Civil. Si te arrestan, apareces en comisaría sin armas y pagas una fianza.

### Armas

Cuatro categorías, con munición limitada y armería clandestina en Zona Franca: cuerpo a cuerpo (puños, bate, navaja), pistolas, subfusiles y escopetas, y armas pesadas solo en misiones finales. Rueda de selección, apuntado con bloqueo suave y coberturas detrás de coches y paredes. Disparar desde la moto o el coche.

### Armerías

Dos armerías clandestinas, cada una con su ambiente. Al entrar, el arma se ve en un banco de trabajo y cada mejora aparece montada al momento.

| Armería | Zona | Qué vende | Se abre |
| --- | --- | --- | --- |
| **El Sótano** | Bajos de un bar del Raval | Pistolas, navajas, chalecos ligeros. Precios de calle | Acto 1 |
| **Nave 17** | Polígono de Zona Franca | Subfusiles, escopetas, rifles, blindaje pesado y explosivos para golpes | Acto 2 |

**Mejoras de armas** (con barras de daño, precisión, cadencia y alcance):

- Cargador ampliado y tambor.
- Mira: punto rojo, holográfica y telescópica.
- Silenciador: no salta la alarma de testigos tan rápido, pero quita algo de daño.
- Empuñadura y culata para menos retroceso.
- Linterna para la noche.
- Munición especial: perforante (atraviesa coches), incendiaria y de punta hueca.
- Acabados: dorado, camuflaje, carbono y grabados con el nombre de tu crew.

**Blindaje del personaje:**

- Barra de blindaje encima de la barra de vida.
- 4 niveles de chaleco: ligero (25 %), medio (50 %), pesado (75 %) y táctico (100 %). Cuanto más pesado, más lento corres.
- Casco y protección de piernas en la Nave 17 para los golpes grandes.
- El chaleco se ve en el modelo del personaje.

### Experiencia y niveles: Reputación

Izan tiene una barra de **Reputación (REP)** arriba de la pantalla que se llena con lo que hace, como el RP de GTA Online. Al llenarla sube de nivel, con animación y sonido.

| Acción | REP |
| --- | --- |
| Robar un coche | +5 |
| Atracar una tienda o gasolinera | +25 |
| Escapar de la policía | +20 por cada estrella |
| Eliminar a un rival de banda | +15 |
| Completar un reparto de mercancía | +40 |
| Ganar una carrera | +50 |
| Conquistar un territorio | +150 |
| Misión de historia | +200 a +500 |
| Golpe grande | +1.000 |
| Conducción arriesgada y acrobacias | +1 a +10 |

**Qué da subir de nivel** (nivel máximo 100):

- Desbloquea armas, mejoras, coches, ropa y casas en las tiendas ("Nivel 15 necesario").
- Mejora poco a poco las estadísticas de Izan: resistencia, disparo, conducción y la barra del Modo Calle.
- Cada 10 niveles, un rango nuevo con título: Chaval, Camello, Soldado, Sicario, Teniente, Capo… hasta **Rey de Barcelona**.
- En multijugador, el nivel y el rango se ven encima del nombre de cada jugador.

Las acciones repetidas en el mismo sitio dan menos REP cada vez, para que no se pueda subir haciendo siempre lo mismo.

### Vehículos

Unos 20 vehículos con nombres parodia de marcas reales (para evitar problemas de licencias): utilitarios tipo Seat, deportivos alemanes, superdeportivos italianos, todoterrenos de lujo, furgonetas, taxis amarillos y negros, autobuses. Motos: scooter de reparto, naked, deportiva y trial. Agua: lancha rápida, moto de agua y yate. Coches con daños visibles, radio, tuneo en el taller (color, llantas, motor, nitro) y garaje para guardarlos.

### Controles: mando de PS4

El juego se juega con mando de PS4 conectado al PC por cable USB o Bluetooth (Gamepad API del navegador). Teclado y ratón siguen funcionando. En pantalla se muestran los botones de PlayStation (✕ ◯ ▢ △) cuando se detecta el mando.

| Botón | A pie | En coche |
| --- | --- | --- |
| Joystick izquierdo | Moverse | Girar |
| Joystick derecho | Cámara | Cámara |
| R2 | Disparar | Acelerar |
| L2 | Apuntar | Frenar / marcha atrás |
| ✕ | Correr (mantener) | Freno de mano |
| △ | Subir a un vehículo | Bajar del vehículo |
| ▢ | Saltar | Mirar atrás |
| ◯ | Pegar / cuerpo a cuerpo | Claxon (pulsar) / radio (mantener) |
| R1 / L1 | Cobertura / rueda de armas (mantener) | Disparar desde el coche / nitro |
| Cruceta | Cambiar arma rápida, móvil (arriba) | Cambiar emisora, luces |
| Touchpad | Cambiar cámara (mantener: cinemática) | Cambiar cámara (mantener: cinemática) |
| Options | Pausa y mapa | Pausa y mapa |
| **L3 + R3 a la vez** | **Habilidad especial** | **Habilidad especial** |

Vibración en choques, disparos y al usar la habilidad. Menú de ajustes para cambiar botones, invertir ejes y ajustar la sensibilidad.

### Habilidad especial: Modo Calle

Al pulsar los dos joysticks a la vez (L3 + R3) se activa el **Modo Calle**, inspirado en la habilidad de Franklin en GTA V: el tiempo va a cámara lenta mientras tú sigues teniendo control total.

- **En coche:** cámara lenta con el coche agarrándose mejor al asfalto, para meterte entre el tráfico, esquivar controles de los Mossos y tomar curvas imposibles.
- **A pie:** cámara lenta al apuntar, para disparar con precisión.
- **Barra de habilidad** al lado del minimapa. Se llena haciendo cosas arriesgadas: conducir en sentido contrario, adelantar rozando, saltos, derrapes y casi-choques.
- Dura unos 8 segundos con la barra llena. Se puede cortar pulsando L3 + R3 otra vez.
- **Efectos:** colores más saturados, el sonido se ahoga y suena el latido del corazón, estelas en las luces de los coches y una vibración suave del mando.
- La barra crece y dura más a medida que avanzas en la historia.
- **En multijugador** no se ralentiza el mundo para los demás: el que la activa recibe mejor agarre y puntería durante esos segundos.

### El móvil del protagonista

Se abre con la cruceta hacia arriba (o la tecla M). Aparece en la mano de Izan en la esquina inferior derecha y el juego no se pausa: puedes usarlo mientras andas o conduces.

| App | Para qué sirve |
| --- | --- |
| **Contactos** | Llamar a Toni Turbo, Nerea, el Capi, Dani y otros. Cada uno ofrece algo: un coche, una misión, un favor o información |
| **Mensajes** | Las misiones llegan por mensaje con foto y ubicación. También mensajes graciosos de personajes y de tu madre |
| **Mapa** | Marcar destino con ruta GPS en la calle |
| **Banco** | Ver dinero negro y limpio, transferir a la crew, pagar fianzas |
| **Wallapop parodia** | Vender coches robados y comprar piezas de segunda mano |
| **Garaje** | Pedir que te traigan cualquier coche de tu garaje |
| **Cámara** | Fotos y selfies con filtros, modo foto para hacer capturas chulas del juego |
| **Música** | Escuchar las emisoras de radio también a pie |
| **Internet** | Webs parodia: noticias que hablan de lo que haces, tienda de ropa online, concesionario de lujo, inmobiliaria |
| **Emergencias (112)** | Llamar a una ambulancia, a los bomberos o a la grúa. Llamar a la policía como distracción en alguna misión |
| **Crew** | En multijugador: invitar amigos, chat, quedar en un punto del mapa |

Extras: llamadas entrantes que suenan y vibran el mando, número de teléfono secreto que desbloquea trucos y un fondo de pantalla que se puede cambiar.

### Voces: llamadas y diálogos hablados

Todas las llamadas, mensajes de voz y escenas de la historia se oyen, con subtítulos.

- Cada personaje tiene su voz propia y reconocible: Izan (joven, de barrio), el Capi (grave, mayor), Nerea (seca y segura), Toni Turbo (rápido y gracioso), Dani (nervioso), el inspector Vidal (frío).
- Voces en castellano de España generadas con un sistema de voz por IA de calidad (por ejemplo Piper, gratuito y sin internet) y guardadas como archivos de audio en el juego. Nunca la voz robótica del navegador.
- Durante una llamada la radio baja de volumen, se oye la voz "a través del teléfono" (filtro de audio) y el mando vibra al sonar.
- Los peatones y la policía también hablan: frases cortas al chocarles, al apuntarles o durante una persecución ("¡Alto, Mossos d'Esquadra!").

### Catálogo de coches

Un catálogo de coches realista, inspirado en The Crew 2, para comprar en el concesionario o desde la app del móvil.

- Unos 40 coches y 12 motos con modelos 3D realistas y detallados (interior, faros, llantas), con nombres parodia de marcas reales y diseños reconocibles.
- Categorías: utilitarios, compactos deportivos, berlinas, SUV, deportivos, superdeportivos, clásicos, todoterrenos, furgonetas y motos.
- Cada coche con ficha: velocidad máxima, 0-100, frenada, manejo, precio y nivel necesario.
- Vista de exposición con el coche girando, cambio de color en vivo y prueba de conducción.
- Cada coche suena distinto (motor, escape, cambios de marcha) y se conduce distinto.
- Los coches de lujo no aparecen en el tráfico normal: se compran, se roban por encargo o se ganan en carreras.

### Talleres

Once talleres repartidos por toda la ciudad, cada uno especializado en un tipo de vehículo y con sus precios. Solo se pueden hacer las mejoras de cada tipo en su taller: a un clásico lo restauras en el Poblenou, a un todoterreno lo preparas en Horta. Al entrar con el coche, la cámara pasa a vista de exposición: el coche gira sobre una plataforma y cada cambio se ve al momento.

| Taller | Zona | Especialidad | Precio |
| --- | --- | --- | --- |
| **Talleres Paco** | Nou Barris | Todo tipo de coches: reparar, pintar y lo básico. El primero que se desbloquea | Barato |
| **Turbo Garage** (de Toni Turbo) | Zona Franca | Deportivos y rendimiento: motor, turbo, nitro. Descuento para la banda | Medio |
| **Drift Sants** | Sants | Coches japoneses y de drift: suspensión, neumáticos, ángulo de giro | Medio |
| **Diagonal Motors** | Diagonal / Pedralbes | Superdeportivos y coches de lujo: pinturas especiales, interiores, blindaje | Caro |
| **Clàssics del Poblenou** | Poblenou | Coches clásicos y antiguos: restauración, cromados, tapicería | Caro |
| **4x4 Collserola** | Horta, al pie de la montaña | Todoterrenos y SUV: elevación, ruedas de montaña, cabrestante, focos | Medio |
| **Moto Gràcia** | Gràcia | Motos: escapes, suspensión, caballito, colores | Medio |
| **Furgos Sant Andreu** | Sant Andreu | Furgonetas y camiones: carga, blindaje para repartos de mercancía, rotulados | Barato |
| **Neones Badalona** | Badalona (territorio de los Halcones) | Tuneo callejero: neones, llantas grandes, equipos de música, suspensión hidráulica | Medio |
| **Marina Port Vell** | Port Vell / Port Olímpic | Barcos y motos de agua: motor, casco, pintura | Caro |
| **Hangar del Prat** | Aeropuerto del Prat | Avionetas y helicópteros: motor, blindaje, pintura | Muy caro |

**Mejoras de rendimiento** (con barras de velocidad, aceleración, frenada y manejo que suben al instalarlas):

- Motor (4 niveles), turbo, escape, transmisión y nitro.
- Frenos, suspensión (más baja = mejor agarre) y neumáticos: deportivos, de drift o antipinchazos.
- Blindaje (5 niveles) y cristales antibalas para las misiones duras.

**Mejoras estéticas:**

- Pintura: brillo, metalizada, mate, perlada, cromada y bicolor. Vinilos y logos de tu crew.
- Llantas (30 modelos), alerones, faldones, parachoques, capós de carbono y lunas tintadas.
- Neones bajo el coche, luces de colores, claxon personalizado y matrícula con el texto que quieras.
- Interior: volante, asientos y color de salpicadero.

**Servicios:**

- Reparar el coche entero.
- **Repintar para despistar a la policía:** entrar con nivel 1 o 2 de búsqueda y salir con otro color lo borra (no funciona con los Mossos persiguiéndote de cerca).
- Guardar el coche en tu garaje o encargar que te lo traigan.

**Extras:**

- **Quedadas de coches** de noche en un parking de Zona Franca: los jugadores enseñan sus coches, se vota el mejor y salen carreras.
- Misiones de Toni Turbo: robar coches concretos por encargo para conseguir piezas exclusivas.
- Todas las mejoras se ven en el multijugador.

### Dinero y economía

Dos monedas: **dinero negro** (lo que ganas en la calle) y **dinero limpio** (el único con el que compras lujos). Para pasar de uno a otro necesitas negocios tapadera: bar, taller, tienda de móviles y discoteca. Cada uno blanquea una cantidad al día del juego. Fuentes de dinero: misiones, golpes, robar coches por encargo, negocios y carreras.

**Formas de ganar dinero**, de menos a más, para que siempre haya algo que hacer:

| Forma | Ejemplos | Ganas (aprox.) | Riesgo |
| --- | --- | --- | --- |
| Atracos rápidos | Gasolineras, supermercados 24 h, estancos, tiendas de móviles. Apuntas al dependiente, vacía la caja (cuanto más le presionas, más rápido) y huyes antes de que llegue la Urbana | 300–1.500 € | Nivel 1–2 |
| Robos en la calle | Cajeros con una furgoneta, carteristas en las Ramblas, robar motos aparcadas | 200–2.000 € | Nivel 1–2 |
| Coches por encargo | Toni Turbo te pide un modelo y un color concreto. Lo robas sin rayarlo y lo entregas | 2.000–15.000 € | Nivel 1–3 |
| Trabajos legales | Taxi, reparto en moto, grúa, carreras para el taller | 100–800 € | Ninguno |
| Carreras y apuestas | Carreras ilegales en Montjuïc y la Ronda, peleas clandestinas | 1.000–20.000 € | Nivel 2 |
| Narcotráfico | Comprar, mover y vender mercancía | 5.000–50.000 € | Nivel 3–4 |
| Negocios | Bar, taller, discoteca: dan dinero cada día del juego aunque no hagas nada | Ingreso pasivo | Redadas |
| Golpes grandes | Joyería de Passeig de Gràcia, furgón blindado, casino, caja del Capi. Con planificación y en cooperativo | 50.000–500.000 € | Nivel 4–5 |

Cada tienda atracada queda cerrada unos días del juego y con más seguridad si vuelves pronto. Los golpes grandes se preparan antes: conseguir planos, un coche rápido, el equipo y la ruta de huida.

### Narcotráfico

Un juego de gestión dentro del juego, siempre abstracto ("mercancía"):

- **Compras** lotes en el puerto o a contactos.
- **Mueves** la mercancía con misiones de reparto: coche, moto o lancha. Cuanto más cargas, más te arriesgas.
- **Vendes** en tus puntos de venta. Cada barrio tiene su precio y su riesgo.
- **Territorio:** el mapa está dividido entre la Familia, los Halcones y Sotavento. Puedes quitarles zonas y ellos atacar las tuyas.
- **Calor:** cuanto más vendes en una zona, más redadas de los Mossos allí.

### Fiestas

Discotecas en el Port Olímpic, raves en Montjuïc, fiestas en la playa y en tu ático. Dentro: baile con minijuego de ritmo, reservado VIP, contactos que dan misiones y reputación. Eventos de ciudad: **Sant Joan** (petardos y hogueras por toda la ciudad), **la Mercè** y las **fiestas de Gràcia**.

### Lujos

Progresión visible de casas: piso compartido en Nou Barris, piso en Gràcia, ático en Diagonal Mar y villa en Pedralbes. Además, yate, coches de colección, relojes y ropa de marca (parodias). Cada casa tiene garaje, armario y una terraza o vistas mejores.

### Garajes

Además del garaje de cada casa, se pueden comprar garajes repartidos por la ciudad para tener una colección de coches. Se compran en la web de la inmobiliaria del móvil y aparecen en el mapa.

| Garaje | Zona | Plazas | Precio |
| --- | --- | --- | --- |
| Parking del barrio | Nou Barris | 2 | Barato |
| Local en bajos | Sants | 4 | Barato |
| Garaje de comunidad | Gràcia | 6 | Medio |
| Nave pequeña | Poblenou | 10 | Medio |
| Parking subterráneo | Eixample (Passeig de Sant Joan) | 10 | Caro |
| Nave industrial | Zona Franca | 20 (también camiones y furgonetas) | Caro |
| Garaje de lujo con ascensor | Diagonal Mar | 20 | Muy caro |
| Búnker de coleccionista | Pedralbes | 50 en varias plantas | Muy caro |
| Amarres | Port Vell y Port Olímpic | 3 barcos | Caro |
| Hangar | Aeropuerto del Prat | 4 avionetas o helicópteros | Muy caro |

- Dentro se pasea entre los coches aparcados, cada uno con su tuneo, y se sale conduciendo el que elijas.
- Los garajes grandes se decoran: suelo, luces, neón con el nombre de tu crew, taller propio para reparar gratis.
- Desde la app Garaje del móvil se pide cualquier coche de cualquier garaje y te lo traen.
- Los coches guardados nunca desaparecen. Si te destruyen uno, se puede recuperar pagando el seguro.
- En multijugador puedes invitar a tus amigos a ver tu colección.

### Multijugador

- **Hasta 8 jugadores** por partida, uno hace de anfitrión.
- **Mundo libre compartido:** pasear, competir y hacer el cafre juntos.
- **Golpes cooperativos** de 2 a 4 jugadores: furgón, joyería, caja del Capi.
- **Carreras** en Montjuïc, la Ronda y el puerto.
- **Crew:** banda propia con nombre, color y negocios compartidos.
- Chat de texto y, más adelante, voz.

### Sorpresas (lo que hará que tus amigos flipen)

- **Radio con emisoras propias:** Ràdio Rumba, BCN Trap FM, Flow Mediterráneo y una tertulia de fútbol absurda. Con locutores que comentan lo que haces ("atención, persecución en la Diagonal").
- **Móvil del protagonista:** apps de mensajes, mapa, banco, una app tipo Wallapop para vender coches robados y otra para pedir vehículos.
- **Clima y día/noche:** atardeceres en la playa, lluvia que vacía las calles, noches con más policía.
- **Día de partido:** cuando juega "el Club", la ciudad se llena de aficionados y tráfico.
- **Turistas:** grupos con palo de selfie, bicis de alquiler y patinetes por todos lados.
- **Grúa municipal:** si aparcas mal, la Urbana se lleva tu coche al depósito.
- **Cámara de réplica:** guardar los últimos 30 segundos para hacer clips y subirlos a TikTok.

### Sabor de Barcelona (lo que hace decir "esto es Barcelona")

- **Caganers escondidos:** 50 figuritas repartidas por la ciudad como coleccionables, como los paquetes ocultos de GTA. Encontrarlas todas da un premio gordo.
- **Terrazas para curarte:** sentarte en un bar, pedir unas bravas y una caña y recuperar vida.
- **Calendario real:** el juego sigue la fecha real. Sant Jordi con rosas y libros por la calle, Navidad con luces en Passeig de Gràcia, Sant Joan con petardos, la Mercè, fiestas de Gràcia.
- **Correfocs y castellers:** en la Mercè, meterte en un correfoc esquivando chispas y ver castells en las plazas.
- **Cómo habla la gente:** todos los diálogos y voces en castellano, con expresiones de aquí ("nen", "tete"). Los turistas hablan en inglés (te piden direcciones, los vendedores de la playa con "cerveza, beer, mojito") y siempre con subtítulos traducidos al castellano.
- **Sátira de la ciudad:** superilles donde no puedes meter el coche, multas por la zona de bajas emisiones si tu coche es viejo y patinetes kamikaze por todas partes.

### Vida de Izan

- **Barbería, tatuajes y gimnasio:** cambiar de corte (degradados, rapados, barba), tatuarse brazos, cuello y manos, e ir al gimnasio para que el cuerpo de Izan cambie de verdad, como en San Andreas. Más músculo = más fuerza en las peleas.
- **Perro compañero:** un perro tipo Chop que te acompaña a pie y en el coche, ataca a los rivales, avisa de la policía y olfatea mercancía escondida. Se le puede acariciar y cambiarle el collar.
- **Pachangas y minijuegos:** fútbol en las pistas del barrio, billar y dardos en los bares, karting en Zona Franca, todos con amigos en multijugador.
- **Decorar tu casa:** muebles, cuadros, consolas y una tele donde el telediario habla de tus golpes y persecuciones.

### Tiempo del juego y dormir

- **Un día del juego dura 48 minutos reales, como en GTA V:** cada 2 segundos reales pasa un minuto en el juego. En una tarde de juego ves varios amaneceres, mediodías, atardeceres y noches, cada uno con su luz, su tráfico y su ambiente.
- **No hay ningún ajuste para cambiar la hora en los menús.** El reloj avanza solo y se guarda con la partida.
- **La única forma de saltar a otra hora es dormir.** Izan se acuesta en la cama de cualquiera de sus casas y, antes de dormir, pone una alarma en el móvil del juego con la hora a la que quiere levantarse (por ejemplo, acostarse de noche y levantarse a las 9:00, o acostarse de día y levantarse a las 22:00).
- Al dormir: fundido a negro, la alarma suena y vibra el mando, Izan se levanta y la ciudad está a esa hora. Desde ahí el reloj sigue avanzando al mismo ritmo.
- Dormir también guarda la partida y recupera la vida.
- Algunas cosas dependen de la hora: discotecas y raves de noche, tiendas que cierran, más policía de madrugada, atascos por la mañana.
- **En multijugador** el reloj es el mismo para todos (lo lleva el servidor, al mismo ritmo) y no se puede dormir para cambiarlo.

### Una ciudad que reacciona

- **Respeto en cada barrio:** cada barrio recuerda cómo lo tratas. Si ayudas a los vecinos, te esconden de la policía y te avisan de redadas. Si lo llenas de tiros, te delatan y llaman antes a los Mossos.
- **Venganzas de las bandas rivales:** si quitas territorio a los Halcones o a Sotavento, contraatacan: te esperan a la salida de casa, te revientan el coche o asaltan tus negocios.
- **Radares y cámaras en las rondas:** si pasas a mucha velocidad o con un coche robado, la policía empieza a buscar ese coche.

### Más formas de jugar

- **Robos en casas de noche:** colarte en pisos y mansiones de Pedralbes sin despertar a nadie, con ruido y linterna como mecánicas de sigilo.
- **Aeropuerto del Prat:** avionetas y helicópteros para sobrevolar Barcelona, escuela de vuelo y misiones de contrabando por aire.
- **Vista en primera persona** opcional, a pie y en coche, viendo el volante y el salpicadero.

## Tecnología y rendimiento

El juego se hace para el navegador con herramientas gratuitas, y tiene que ir a 60 FPS en un portátil con gráficos integrados (Intel Core 5 120U, 16 GB de RAM).

| Parte | Herramienta | Por qué |
| --- | --- | --- |
| Motor 3D | Three.js + TypeScript + Vite | Funciona en cualquier navegador y Claude Code lo domina |
| Físicas | Rapier (versión web) | Coches, choques y personajes estables y rápidos |
| Personajes y animaciones | Modelos GLB de Mixamo / Quaternius / Kenney | Gratis y con animaciones de andar, correr y disparar |
| Multijugador | Servidor Node.js con Colyseus | Salas de hasta 8 jugadores, sincroniza posiciones y coches |
| Publicar el juego | GitHub Pages (el juego) + Render o Fly.io (el servidor) | Gratis o casi; los amigos entran con un enlace |
| Guardado | Navegador (local) + servidor para el multijugador | Progreso que no se pierde |
| Sonido | Howler.js + música sin copyright | Radio, motores, disparos y ambiente |

**Reglas de rendimiento** que Claude Code debe cumplir siempre:

- La ciudad se carga por trozos (chunks) según dónde estés y se descarga lo lejano.
- Niveles de detalle (LOD): los edificios lejanos son cajas simples.
- Instancing para coches, árboles, farolas y peatones repetidos.
- Luz "cocinada" en texturas en vez de muchas luces en tiempo real. Sombras solo cerca.
- Máximo de unos 30 coches de tráfico y 40 peatones activos a la vez.
- Menú de gráficos: Bajo, Medio y Alto, con Medio por defecto.
- Contador de FPS en modo desarrollo.

## Guía gráfica

El objetivo es que una captura del juego pueda pasar por GTA V con gráficos medios. Se consigue con luz, materiales y detalle de calle, no con polígonos.

### Requisito número 1: que vaya en un portátil normal

El juego tiene que ir fluido en un portátil de unos 1.000 € sin tarjeta gráfica, como el del creador: HP OmniBook 3, Intel Core 5 120U, gráficos Intel integrados, 16 GB de RAM y Windows 11. Objetivo: 60 FPS en preset Medio y nunca por debajo de 30. Al arrancar por primera vez, el juego detecta el ordenador y elige solo el preset. Todo lo que se añada se prueba pensando en este portátil. Si algo no cabe, se optimiza, no se quita calidad visible.

### Paisaje: prioridad absoluta

El paisaje es lo primero que ve el jugador y tiene que quitar el hipo. No vale "aceptable".

- **El sol:** disco solar con halo, rayos de luz entre edificios y árboles (god rays), destello en la cámara, sombras largas y doradas al atardecer, y reflejo del sol en el mar y en los cristales de los rascacielos.
- **Las montañas:** Collserola, el Tibidabo y Montjuïc con el relieve real (datos de elevación del Institut Cartogràfic de Catalunya). Bosques de pinos y encinas densos, rocas, caminos y la silueta azulada con niebla cuando se ven desde lejos.
- **El horizonte:** desde cualquier punto alto tiene que verse la ciudad entera, el mar fundiéndose con el cielo y las montañas detrás, como en una postal.
- **Los edificios:** muy currados de cerca y de lejos. Cada fachada con relieve, balcones, persianas, toldos, aires acondicionados y suciedad realista. Nada de edificios planos o repetidos que canten.
- **La vegetación:** plátanos en las calles, palmeras en el litoral, parques con césped y árboles que se mueven con el viento.

### Cámaras

Como en GTA, se cambia entre varias cámaras pulsando el touchpad del mando (o la tecla V). El juego recuerda la elegida, por separado a pie y en coche.

- **Tercera persona cerca:** detrás del hombro. Por defecto a pie.
- **Tercera persona media:** por defecto en coche.
- **Tercera persona lejos:** para ver bien el tráfico y las persecuciones.
- **Primera persona:** opcional, nunca forzada. En coche se ve el volante y el salpicadero.
- **Cámara cinemática en coche:** planos de película (desde el lateral, desde el suelo, desde lejos) manteniendo pulsado el touchpad.
- **Mirar atrás** en coche con ▢.

### Luz y cielo (lo que más se nota)

- Cielo físico con sol que se mueve y nubes volumétricas o en capas que proyectan sombra.
- 6 momentos del día con su propia corrección de color: amanecer rosado, mediodía blanco y duro, tarde dorada, atardecer naranja, hora azul y noche.
- Niebla atmosférica que azulea lo lejano, como la calima de Barcelona vista desde Montjuïc.
- Iluminación global aproximada con sondas de luz por zona, para que los callejones del Raval queden en penumbra y las avenidas brillen.
- De noche: farolas naranjas, neones en el Port Olímpic, ventanas encendidas al azar, faros y luces de freno que iluminan el asfalto.

### Materiales

- Coches con pintura de dos capas (MeshPhysicalMaterial con clearcoat), cromados, cristales con reflejo y faros con brillo.
- Asfalto con grietas, parches y marcas viales gastadas. Con lluvia: charcos con reflejos y el suelo oscurecido.
- Fachadas con texturas de piedra, ladrillo y estuco de alta resolución, con mapas normales para dar relieve.
- Agua del mar con oleaje, reflejo del cielo, espuma en la orilla y transparencia en la playa.

### Detalle de Barcelona (lo que la hace reconocible)

- Aceras con la baldosa de la flor de Barcelona (el panot), bordillos altos y alcorques.
- Edificios del Eixample con chaflanes, balcones de forja, persianas verdes y portales altos. Algunos modernistas con trencadís.
- Ventanas con interiores falsos (interior mapping, el truco de GTA): parece que hay habitaciones dentro sin coste extra.
- Mobiliario urbano: contenedores de colores, papeleras, bancos, motos aparcadas, quioscos, terrazas de bar, estaciones de bicis.
- Ropa tendida, aires acondicionados, antenas, grafitis y carteles en el Raval y Nou Barris.
- Monumentos clave modelados con detalle: Sagrada Família, torres Mapfre, Torre Glòries, teleférico del puerto, Colón.
- Árboles (plátanos de sombra) y palmeras que se mueven con el viento.

### Efectos de cámara

- Postprocesado: bloom suave, SSAO, reflejos en pantalla (SSR) para suelos mojados y coches, antialiasing temporal, viñeteado leve y grano fino.
- Filtro de color cálido tipo cine (LUT) inspirado en el look de Los Santos.
- Desenfoque de movimiento a alta velocidad, profundidad de campo en cinemáticas y en el móvil del protagonista.
- Partículas: humo de ruedas al derrapar, chispas al rozar, cristales rotos, polvo, petardos en Sant Joan.
- Clima: sol, nublado, lluvia con gotas en cámara, tormenta con rayos.

### Personajes y coches

- Personajes con modelos realistas de piel, ropa con arrugas y animaciones con mezcla suave entre andar, correr y girar.
- El protagonista con varios conjuntos de ropa que cambian su modelo de verdad.
- Coches con interior visible, ruedas que giran y giran al volante, suspensión que se mueve, daños que abollan la carrocería.

### Cómo se mantiene fluido

- Renderer WebGPU de Three.js cuando el navegador lo soporte, con WebGL de reserva.
- Impostores (fotos 3D) para edificios lejanos, LOD en todo, sombras en cascada solo a media distancia.
- Presets: Ultra (todo), Alto, Medio (sin SSR ni nubes volumétricas, sombras más cortas) y Bajo. El aspecto realista debe mantenerse en Medio.

### Control de calidad visual

Al terminar cada fase, Claude Code hace capturas automáticas del juego (con Playwright) en los mismos sitios y a la misma hora que las imágenes de referencia, más la Ronda de día. Las revisa, las compara con esas imágenes y corrige lo que se vea falso antes de dar la fase por buena.

### Imágenes de referencia

Tres imágenes de concepto hechas con Gemini (Nano Banana 2.1) marcan el aspecto que buscamos. No son capturas del juego: son el objetivo de estilo con el que se comparan las capturas.

| Archivo | Qué muestra | Qué tiene que copiar el juego |
| --- | --- | --- |
| [01-eixample-atardecer.png](https://ai-thumbnails.s3.amazonaws.com/editor/2525abe3-586f-4eda-8431-6405415d1447/a032680d-479c-4b3c-9442-160b59c2b7f3.png) | Deportivo rojo por una avenida del Eixample al atardecer, con la Sagrada Família al fondo | Luz dorada y calima, reflejos en la pintura, balcones y chaflanes, HUD con minimapa y dinero |
| [02-barceloneta-noche.png](https://ai-thumbnails.s3.amazonaws.com/editor/2525abe3-586f-4eda-8431-6405415d1447/56eade36-d019-4fc9-8597-2abde46079fc.png) | Izan andando de noche por el paseo de la Barceloneta | Aspecto del protagonista, luces de chiringuitos y neones, suelo mojado con reflejos |
| [03-raval-lluvia.png](https://ai-thumbnails.s3.amazonaws.com/editor/2525abe3-586f-4eda-8431-6405415d1447/862e03a8-1e28-49c2-9162-46f8f5ae0b49.png) | Persecución de los Mossos bajo la lluvia por una calle del Raval, con helicóptero | Luces azules en los charcos, foco del helicóptero, ropa tendida y grafitis, indicador de búsqueda |

En el repositorio van en la carpeta referencias/ con estos mismos nombres.

## Listón de calidad y enganche

El juego tiene que enganchar en los primeros 30 segundos y hacer que la gente diga "una más" a las 3 de la mañana. Nada se da por terminado si no cumple esto.

### Los primeros 5 minutos

1. Sin menús largos: pulsar Jugar y estar en la calle en menos de 10 segundos.
2. Arranca con una escena potente: Izan saliendo del portal en Nou Barris al atardecer, el móvil vibra, un mensaje de Dani: "Lo siento, bro".
3. En el primer minuto ya has robado un coche y suena la radio.
4. En el minuto 3, primera persecución con la Urbana.
5. En el minuto 5, primer dinero, primera subida de nivel y la marisquería del Capi marcada en el mapa.

### Que todo se sienta bien al tocarlo

- **Conducción:** el coche pesa, derrapa de forma controlable, el motor ruge al acelerar, la cámara se aleja con la velocidad y tiembla en los choques.
- **Disparos:** retroceso, fogonazo, casquillos, sonido potente, marca de impacto con sonido, vibración del mando.
- **Choques:** chispas, cristales, piezas que salen volando, abolladuras, el sonido del metal.
- **Recompensas:** cada ganancia de dinero o REP con número flotante y sonido satisfactorio; subir de nivel con animación a pantalla completa de 2 segundos.

### Siempre algo que hacer

- El móvil vibra cada pocos minutos con algo: un encargo, una carrera, un chivatazo, un mensaje gracioso.
- Eventos aleatorios por la calle: un furgón de caudales que pasa, un robo a un turista, una persecución de la policía a otro, un coche de lujo aparcado con las llaves puestas.
- Siempre hay un objetivo a la vista: el siguiente nivel, el siguiente coche, la siguiente casa.
- Desafíos diarios y semanales ("escapa de 3 estrellas en la Diagonal") con premio.

### Para compartir y picarse con los colegas

- Cámara de réplica para clips de TikTok.
- Clasificaciones entre amigos: más dinero, tiempo con 5 estrellas, mejores tiempos en carreras.
- Momentos "no me lo creo": rampas escondidas, saltos desde los Búnkers, secretos y easter eggs por la ciudad.

### El listón

Antes de dar algo por bueno, Claude Code se pregunta: "¿Esto aguantaría al lado de GTA V en un vídeo de YouTube?" y "¿Un chaval de 18 años lo jugaría una hora seguida?". Si la respuesta es no, se repite.

### Coherencia: nada sin sentido

- Todo tiene que tener lógica: la policía no aparece de la nada delante de ti, los peatones no atraviesan paredes, los coches circulan por su carril y en su sentido real.
- Cada misión tiene un porqué dentro de la historia y los personajes se acuerdan de lo que ha pasado.
- Precios, recompensas y niveles equilibrados: nada que se consiga demasiado fácil o imposible.
- Si algo no encaja o no está claro, Claude Code pregunta antes de hacerlo.

## Plan por zonas

El juego se construye en 6 zonas. Cada zona se termina del todo, se juega y se pule antes de empezar la siguiente, así siempre hay algo jugable y espectacular. Cada zona añade su trozo de Barcelona real, los sistemas que tienen sentido allí y sus misiones. Este plan manda sobre el orden de las fases del prompt maestro.

| Zona | Barrios | Lo nuevo que trae | Misiones |
| --- | --- | --- | --- |
| **1. El centro y el mar** | Ciutat Vella (Raval, Gòtic, Born), Barceloneta, Port Vell | Toda la base: gráficos, mar, sol, conducción, a pie, cámaras, mando de PS4, Modo Calle, policía niveles 1 a 3, robar coches, atracos, móvil básico con llamadas habladas, armería El Sótano, tiempo y dormir en un piso franco | 2, 3 y 5 |
| **2. El Eixample y Gràcia** | Eixample, Gràcia, Park Güell | Sagrada Família y Passeig de Gràcia, policía niveles 4 y 5, catálogo de coches y concesionario, Diagonal Motors y Moto Gràcia, garajes, reputación y niveles, barbería, tatuajes y gimnasio, metro, mapa 2D/3D y GPS Ruta | 7 y 13 |
| **3. El barrio y la montaña** | Nou Barris, Sant Andreu, Horta, Búnkers, Collserola, Tibidabo, Rondas | Escena inicial de Izan, su piso, Talleres Paco, Furgos Sant Andreu y 4x4 Collserola, montañas con relieve real, túneles de las Rondas, radares, respeto en cada barrio, perro | 1 y 10 |
| **4. Montaña, estadio y polígonos** | Montjuïc, Sants, Les Corts, Zona Franca, Pedralbes | Turbo Garage, Drift Sants, Nave 17, circuito y carreras, Font Màgica, estadio del Club, robos en casas, narcotráfico y negocios, golpes grandes | 4, 6, 8, 9 y 14 |
| **5. La costa y las bandas** | Poblenou, Port Olímpic, Diagonal Mar, Sant Martí, Badalona | Discotecas y fiestas, ático y yate, Clàssics del Poblenou, Neones Badalona, Marina, guerra de territorios y venganzas de bandas | 11, 12, 15, 16, 17 y los 3 finales |
| **6. El cielo y los colegas** | Aeropuerto del Prat y unión de todo el mapa | Avionetas y helicópteros, Hangar del Prat, multijugador completo, eventos del calendario (Sant Joan, la Mercè, Sant Jordi), radio completa, desafíos diarios y pulido final | Secundarias |

### Cómo pedírselo a Claude Code

1. La primera vez, pega el documento entero actualizado para que sustituya GDD.md.
2. Después pega el prompt de la Zona 1. Responde a sus preguntas y aprueba su plan.
3. Juega la zona. Si algo no te convence, díselo con detalle hasta que quede bien.
4. Cuando la zona esté perfecta, pega el prompt de la siguiente. Cada prompt es el mismo cambiando el número de zona:

```text
Vamos con la ZONA 1 de la sección "Plan por zonas" de GDD.md. Lee otra vez GDD.md y CLAUDE.md.

1. Antes de tocar nada, hazme todas las preguntas que tengas sobre esta zona, en castellano sencillo, y espera mis respuestas.
2. Hazme un plan de la zona por partes y espera mi OK.
3. Construye SOLO esta zona: sus barrios reales a escala 1:1, todo lo que la tabla dice que trae y sus misiones, cumpliendo todas las secciones de GDD.md que le afecten (gráficos, paisaje, requisito del portátil, coherencia, listón de calidad).
4. Al acabar cada parte, enséñame capturas de antes y después y haz commit.
5. Al terminar la zona, juega tú mismo de punta a punta, arregla los fallos y dame una lista de cómo probarla. No empieces la siguiente zona hasta que yo te lo diga.
```

Para las siguientes, cambia "ZONA 1" por "ZONA 2", "ZONA 3" y así hasta la 6.

## Prompt maestro

Pega esto en Claude Code la primera vez. Después, en cada sesión nueva, basta con "Lee GDD.md y PROGRESO.md y haz la Fase X".

```text
Eres un desarrollador senior de videojuegos y diseñador técnico, experto en Three.js, físicas y juegos de mundo abierto tipo GTA. Vas a construir conmigo "BCN: La Deuda", un juego de mundo abierto en tercera persona ambientado en Barcelona, con multijugador, que se juega en el navegador.

DOCUMENTO DE DISEÑO
- En la raíz del repositorio está GDD.md con todo el diseño: historia, personajes, mapa, sistemas, tecnología y reglas de rendimiento. Léelo entero antes de empezar y respétalo. Si algo no está claro, decide tú con criterio de experto y anótalo.

TECNOLOGÍA (obligatoria)
- Three.js + TypeScript + Vite. Físicas con Rapier (@dimforge/rapier3d-compat).
- Multijugador con un servidor Node.js + Colyseus en la carpeta /server.
- Assets 3D gratuitos con licencia libre (Kenney, Quaternius, Poly Pizza, Mixamo). Si un asset no está disponible, crea una versión con geometría y materiales de Three.js que se vea bien y déjala preparada para sustituir.
- Publicación del cliente en GitHub Pages con una GitHub Action.

REQUISITO NÚMERO 1: tiene que ir fluido (60 FPS en Medio, nunca menos de 30) en un portátil de unos 1.000 € sin tarjeta gráfica: HP OmniBook 3, Intel Core 5 120U, gráficos Intel integrados, 16 GB de RAM. Detección automática del preset al arrancar.

PAISAJE: prioridad absoluta. Sol, montañas (relieve real), horizonte, vegetación y edificios tienen que verse muy currados. Sigue la sección "Paisaje: prioridad absoluta" de GDD.md.

CÁMARAS: varias cámaras como en GTA (tercera persona cerca, media y lejos, primera persona opcional y cinemática), cambiando con el touchpad o la tecla V. Nunca primera persona forzada.

GRÁFICOS (prioridad máxima: lo más parecido posible a GTA V)
- Sigue al pie de la letra la sección "Guía gráfica" de GDD.md en todas las fases.
- En la carpeta referencias/ hay 3 imágenes de concepto con el aspecto que buscamos (si no están, descárgalas de los enlaces de GDD.md). Míralas antes de cada fase: son el objetivo de estilo.
- Al acabar cada fase, haz capturas con Playwright en los sitios de control de la guía, compáralas con las imágenes de referencia, revísalas con ojo de director de arte y corrige lo que se vea falso.
- Render realista: materiales PBR, mapas de entorno HDR, tone mapping ACES, sombras suaves en cascada, reflejos en coches y charcos.
- Postprocesado: bloom, oclusión ambiental (SSAO), corrección de color cálida, profundidad de campo en cinemáticas y desenfoque de movimiento a alta velocidad.
- Assets realistas gratuitos: texturas y cielos de Poly Haven y ambientCG, modelos CC0 de Sketchfab y Poly Pizza. Coches y personajes con el máximo detalle que permita el rendimiento.
- Ciudad con detalle de calle: aceras, farolas, bancos, contenedores, árboles, carteles, ropa tendida en los balcones del Raval.
- Preset Ultra con todo activado y preset Medio que mantenga el aspecto realista recortando efectos.

RENDIMIENTO (no negociable)
- Debe ir a 60 FPS en un portátil con gráficos Intel integrados y 16 GB de RAM.
- Ciudad por chunks, LOD, instancing, luz cocinada, sombras solo cerca, límites de tráfico y peatones, menú de gráficos Bajo/Medio/Alto.

FORMA DE TRABAJAR
- Trabajamos por ZONAS, en el orden de la sección "Plan por zonas" de GDD.md (manda sobre la lista de fases de abajo). Haz SOLO la zona que te pida. No adelantes trabajo de otras zonas.
- Al empezar una fase: explícame en 5 líneas qué vas a hacer. Al acabar: lista de lo hecho, cómo probarlo y qué queda pendiente.
- Mantén un archivo PROGRESO.md con el estado de cada fase y las decisiones tomadas.
- Código ordenado por módulos (/src/world, /src/vehicles, /src/player, /src/police, /src/missions, /src/economy, /src/ui, /src/audio, /src/net). Nada de archivos gigantes.
- Prueba que compila y que no hay errores en consola antes de dar una fase por terminada. Haz commit al final de cada fase con un mensaje claro.
- Mapa: Barcelona real a escala 1:1 (distancias reales, coordenadas reales y origen flotante) generada con datos de OpenStreetMap (calles, sentidos, edificios con su altura, parques, túneles, puentes, Rondas a varios niveles y relieve real), con los puntos de interés y el mar realista de GDD.md. Sigue también las secciones "Fachadas reales", "Estadio del Club", "Transporte público" y "Mapa y GPS" (mapa con zoom y vista 2D/3D tipo GTA VI, GPS propio por voz, la app "Ruta", sin usar Google ni servicios externos).
- Hora: un día del juego dura 48 minutos reales como en GTA V (1 minuto del juego = 2 segundos reales), sin ajuste de hora en los menús. Solo se salta de hora durmiendo en casa con una alarma del móvil del juego (sección "Tiempo del juego y dormir" de GDD.md). En multijugador, reloj común del servidor.
- Controles: soporte completo de mando de PS4 desde la Fase 2 (Gamepad API), con el mapa de botones y la habilidad especial Modo Calle (L3 + R3) de GDD.md.
- Textos, diálogos y voces del juego en castellano. Los nombres de calles y carteles, como en la realidad. Los turistas hablan en inglés, siempre con subtítulos en castellano.
- Drogas y narcotráfico solo como mecánicas abstractas de juego ("mercancía", rutas, precios, territorios). Nunca procesos reales.
- Marcas de coches, ropa y tiendas: nombres parodia, nunca marcas reales.

FASES
1. Base y ciudad: proyecto, cámara, ciclo día/noche, mapa con las 10 zonas en bloques reconocibles (cuadrícula del Eixample, mar, Montjuïc, puerto), carga por chunks.
2. Conducción: coche con físicas arcade divertidas, cámara de persecución, daños, 5 coches distintos, minimapa.
3. A pie: personaje animado (andar, correr, saltar, pelear), subir y bajar de coches, robar coches.
4. Ciudad viva: tráfico con semáforos, peatones, turistas, motos y patinetes, metro como viaje rápido.
5. Policía: sistema de 5 niveles (Guàrdia Urbana, Mossos, BRIMO, helicóptero, GEI), persecuciones, arresto y fianza, fama del protagonista.
6. Armas y combate: 4 categorías, rueda de selección, apuntado, coberturas, disparar desde vehículos, armería.
7. Dinero y lujos: todas las formas de ganar dinero de GDD.md (atracos a gasolineras y tiendas 24 h, coches por encargo, trabajos legales, carreras, golpes), dinero negro y limpio, negocios tapadera, tiendas de ropa, concesionario, casas con garaje, garajes comprables por toda la ciudad (sección "Garajes" de GDD.md) y los 11 talleres especializados por tipo de vehículo de la sección "Talleres" de GDD.md (rendimiento, estética, repintado para despistar a la policía y quedadas de coches).
8. Misiones e historia: sistema de misiones con cinemáticas simples y diálogos; el Acto 1 completo de GDD.md.
9. Narcotráfico y bandas: compra, transporte, venta, territorios de la Familia, los Halcones y Sotavento, redadas según el calor.
10. Fiestas y eventos: discotecas con minijuego de ritmo, raves, Sant Joan, la Mercè, día de partido.
11. Actos 2 y 3: resto de misiones y los 3 finales.
12. Multijugador: salas de hasta 8, mundo libre, golpes cooperativos, carreras, crews, chat.
13. Sonido y radio: emisoras con locutores, motores, disparos, ambiente por barrio.
14. Pulido final: menús, ajustes, guardado, móvil del protagonista, cámara de réplica, optimización y publicación.

EMPIEZA AHORA: lee GDD.md, mira las imágenes de referencias/, crea PROGRESO.md con las 14 fases y haz la FASE 1.
```

**Consejo:** cuando una fase quede bien, pídele mejoras concretas antes de seguir ("haz que el coche derrape más", "más edificios en el Eixample"). Es mejor una base sólida que muchas cosas a medias.
