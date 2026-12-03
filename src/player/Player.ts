// Izan a pie: controlador de personaje de Rapier (cápsula cinemática), andar, correr, saltar y pegar.
import * as THREE from 'three';
import type RAPIER_T from '@dimforge/rapier3d-compat';
import { R } from '../core/physics';
import type { Actions } from '../core/input';
import { CharacterModel } from './CharacterModel';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';

export class Player {
  readonly model: CharacterModel;
  readonly body: RAPIER_T.RigidBody;
  readonly collider: RAPIER_T.Collider;
  private ctrl: RAPIER_T.KinematicCharacterController;
  readonly position = new THREE.Vector3();
  heading = 0; // radianes, 0 = mirando a +z
  private vy = 0;
  grounded = true;
  speed = 0;
  stamina = 1;
  /** true mientras Izan va en coche (el cuerpo se aparca fuera del mundo) */
  inVehicle = false;
  punchCooldown = 0;
  onPunch: ((x: number, z: number, dirX: number, dirZ: number) => void) | null = null;

  constructor(physics: RAPIER_T.World, gltf: GLTF, x: number, y: number, z: number) {
    // chándal oscuro con detalles claros (provisional hasta tener el modelo de Izan)
    this.model = new CharacterModel(gltf, { body: 0x1b1d22, joints: 0x3a3d44 });
    this.body = physics.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + 0.9, z));
    this.collider = physics.createCollider(R.ColliderDesc.capsule(0.55, 0.32).setFriction(0), this.body);
    this.ctrl = physics.createCharacterController(0.05);
    this.ctrl.enableAutostep(0.35, 0.25, true); // subir bordillos y escalones
    this.ctrl.enableSnapToGround(0.4);
    this.ctrl.setMaxSlopeClimbAngle(50 * Math.PI / 180);
    this.ctrl.setApplyImpulsesToDynamicBodies(true);
    this.position.set(x, y, z);
  }

  /** a: entradas; camYaw: hacia dónde mira la cámara (el movimiento es relativo a ella). */
  update(dt: number, a: Actions, camYaw: number, jump: boolean, punch: boolean) {
    if (this.inVehicle) return;
    const mx = a.moveX, my = a.moveY;
    const mag = Math.min(1, Math.hypot(mx, my));
    const sprint = a.sprint && this.stamina > 0.05;
    const target = mag < 0.1 ? 0 : sprint ? 6.8 : mag > 0.7 ? 2.4 : 1.4 * (mag / 0.7) + 0.6;
    this.speed = THREE.MathUtils.damp(this.speed, target, 8, dt);
    this.stamina = THREE.MathUtils.clamp(this.stamina + (sprint && mag > 0.1 ? -dt * 0.08 : dt * 0.12), 0, 1);
    let dx = 0, dz = 0;
    if (mag > 0.1) {
      // adelante = dirección de la cámara; derecha = (-cos, sin) en x,z
      const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
      const rx = -fz, rz = fx;
      dx = fx * my + rx * mx; dz = fz * my + rz * mx;
      const l = Math.hypot(dx, dz); dx /= l; dz /= l;
      const want = Math.atan2(dx, dz);
      let diff = want - this.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.heading += diff * Math.min(1, dt * 12);
    }
    if (this.grounded && jump) { this.vy = 5.2; this.grounded = false; }
    this.vy -= 18 * dt;
    const desired = { x: dx * this.speed * dt, y: this.vy * dt, z: dz * this.speed * dt };
    this.ctrl.computeColliderMovement(this.collider, desired);
    const mv = this.ctrl.computedMovement();
    const t = this.body.translation();
    this.body.setNextKinematicTranslation({ x: t.x + mv.x, y: t.y + mv.y, z: t.z + mv.z });
    this.grounded = this.ctrl.computedGrounded();
    if (this.grounded && this.vy < 0) this.vy = -1;
    // pegar
    this.punchCooldown -= dt;
    if (punch && this.punchCooldown <= 0) {
      this.punchCooldown = 0.45;
      this.model.punchT = 0;
      setTimeout(() => this.onPunch?.(this.position.x, this.position.z, Math.sin(this.heading), Math.cos(this.heading)), 120);
    }
    // animación
    if (this.speed > 4) this.model.play('run', 0.2, this.speed / 6.5);
    else if (this.speed > 0.3) this.model.play('walk', 0.25, Math.max(0.6, this.speed / 1.5));
    else this.model.play('idle', 0.3);
  }

  /** Tras el paso de físicas: lee la posición. */
  postStep() {
    const t = this.body.translation();
    this.position.set(t.x, t.y - 0.87, t.z);
  }

  sync(dt: number) {
    this.model.air = THREE.MathUtils.damp(this.model.air, this.grounded ? 0 : 1, 10, dt);
    this.model.root.position.copy(this.position);
    this.model.root.rotation.y = this.heading;
    this.model.root.visible = !this.inVehicle;
    if (!this.inVehicle) this.model.update(dt);
  }

  teleport(x: number, y: number, z: number, heading?: number) {
    this.body.setTranslation({ x, y: y + 0.9, z }, true);
    this.body.setNextKinematicTranslation({ x, y: y + 0.9, z });
    this.position.set(x, y, z);
    this.vy = 0;
    if (heading !== undefined) this.heading = heading;
  }

  setInVehicle(v: boolean) {
    this.inVehicle = v;
    this.collider.setEnabled(!v);
  }
}
