# BCN: La Deuda

Mundo abierto en tercera persona en la Barcelona real (escala 1:1, datos de OpenStreetMap), para el navegador.

> "Te deben 40.000 €. Para cobrarlos tendrás que convertirte en lo que la ciudad siempre pensó que eras."

- Diseño completo: [GDD.md](GDD.md)
- Estado del desarrollo: [PROGRESO.md](PROGRESO.md)

## Jugar en local

```bash
npm install
npm run dev
```

Abre la dirección que aparece (normalmente http://localhost:5173). Funciona con teclado y ratón o con mando de PS4.

| Acción | Teclado | Mando PS4 |
| --- | --- | --- |
| Acelerar / frenar | W / S | R2 / L2 |
| Girar | A / D | Joystick izquierdo |
| Cámara | Ratón | Joystick derecho |
| Freno de mano | Espacio | ✕ |
| Nitro | Mayús | L1 |
| Mirar atrás | C | ▢ |
| Cambiar cámara | V | Touchpad (mantener: cinemática) |
| Modo Calle | Q + E | L3 + R3 |
| Luces | L | Cruceta abajo |
| Volver a la calle | R | — |

## Prueba de rendimiento

Abre el juego con `?bench` al final de la dirección (por ejemplo `http://localhost:5173/?bench`), pulsa **Jugar** y no toques nada durante 40 segundos. La cámara recorre el Passeig de Colom, el Gòtic, el Raval y la playa, y al final aparece un recuadro con los FPS medios y el 1 % más bajo. Puedes forzar un preset con `&preset=medio` (o `bajo`, `alto`, `ultra`).

## Datos y créditos
- Mapa: © colaboradores de OpenStreetMap (ODbL).
- Texturas: ambientCG (CC0).
- Voces: generadas con Piper (voces es_ES davefx, sharvard, carlfm y en_US lessac).
- Personajes provisionales: Xbot y Michelle de los ejemplos de three.js (animaciones de Mixamo).
