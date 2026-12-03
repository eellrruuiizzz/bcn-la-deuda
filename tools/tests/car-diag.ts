import RAPIER from '@dimforge/rapier3d-compat';
import { initPhysics } from '../../src/core/physics.ts';
import { Car } from '../../src/vehicles/Car.ts';
import { CAR_SPECS } from '../../src/vehicles/CarModel.ts';
const world = await initPhysics();
world.createCollider(RAPIER.ColliderDesc.cuboid(2000, 1, 2000).setTranslation(0, 1, 0));
const car = new Car(world, CAR_SPECS[2], 0, 3, 0, 0);
const a = { moveX: 0, moveY: 0, camX: 0, camY: 0, throttle: 1, brake: 0, handbrake: false, nitro: false, lookBack: false, horn: false };
for (let i = 0; i < 9 * 60; i++) {
  car.update(1 / 60, i < 120 ? { ...a, throttle: 0 } : a); world.step();
  if (i % 30 === 0) {
    const c = car.controller;
    const up = { x: 0, y: 1, z: 0 };
    const q = car.body.rotation();
    const upY = 1 - 2 * (q.x * q.x + q.z * q.z);
    const lv = car.body.linvel();
    console.log((i / 60).toFixed(1), 'y', car.position.y.toFixed(2), 'upY', upY.toFixed(2), 'kmh', (car.speed * 3.6).toFixed(0), 'linvel', lv.x.toFixed(1), lv.y.toFixed(1), lv.z.toFixed(1),
      'contact', [0, 1, 2, 3].map((k) => (c.wheelIsInContact(k) ? 1 : 0)).join(''), 'susp', [0, 1, 2, 3].map((k) => (c.wheelSuspensionLength(k) ?? 0).toFixed(2)).join(','), up.y);
  }
}
