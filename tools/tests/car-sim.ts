// Prueba sin pantalla de la física del coche: reposo, aceleración, frenada y giro.
import RAPIER from '@dimforge/rapier3d-compat';
import { initPhysics } from '../../src/core/physics.ts';
import { Car } from '../../src/vehicles/Car.ts';
import { CAR_SPECS } from '../../src/vehicles/CarModel.ts';

const world = await initPhysics();
world.createCollider(RAPIER.ColliderDesc.cuboid(2000, 1, 2000).setTranslation(0, 1, 0)); // suelo a y=2
const car = new Car(world, CAR_SPECS[2], 0, 3, 0, 0);
const base = { moveX: 0, moveY: 0, camX: 0, camY: 0, throttle: 0, brake: 0, handbrake: false, nitro: false, lookBack: false, horn: false };
const run = (secs: number, a: Partial<typeof base>, label: string) => {
  for (let i = 0; i < secs * 60; i++) { car.update(1 / 60, { ...base, ...a }); world.step(); }
  const f = car.forward();
  console.log(label.padEnd(26), `vel ${(car.speed * 3.6).toFixed(1)} km/h`, `pos (${car.position.x.toFixed(1)}, ${car.position.y.toFixed(2)}, ${car.position.z.toFixed(1)})`, `rumbo (${f.x.toFixed(2)}, ${f.z.toFixed(2)})`);
};
run(3, {}, 'reposo 3 s');
run(4, { throttle: 1 }, 'acelerar 4 s');
run(4, { throttle: 1 }, 'acelerar 4 s más');
run(2, { throttle: 1, moveX: 1 }, 'acelerar + derecha 2 s');
run(3, { brake: 1 }, 'frenar 3 s');
run(3, { brake: 1 }, 'marcha atrás 3 s');
