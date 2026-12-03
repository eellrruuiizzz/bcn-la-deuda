// Coche con físicas arcade sobre el controlador de vehículos de Rapier: pesa, derrapa de forma
// controlable con el freno de mano, nitro, y Modo Calle con más agarre.
import * as THREE from 'three';
import type RAPIER_T from '@dimforge/rapier3d-compat';
import { R } from '../core/physics';
import { buildCarModel, type CarSpec, type CarVisual } from './CarModel';
import type { Actions } from '../core/input';

const FWD = new THREE.Vector3();

export class Car {
  readonly body: RAPIER_T.RigidBody;
  readonly controller: RAPIER_T.DynamicRayCastVehicleController;
  readonly visual: CarVisual;
  /** posición en coordenadas de mundo */
  readonly position = new THREE.Vector3();
  readonly quaternion = new THREE.Quaternion();
  speed = 0; // m/s (con signo, hacia delante)
  steer = 0;
  nitro = 1; // 0..1
  grip = 1; // multiplicador (Modo Calle)
  braking = false;
  lastImpact = 0;
  private prevVel = new THREE.Vector3();
  private wheelSpin = [0, 0, 0, 0];

  constructor(physics: RAPIER_T.World, readonly spec: CarSpec, x: number, y: number, z: number, heading: number) {
    this.visual = buildCarModel(spec);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading);
    this.body = physics.createRigidBody(
      R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
        .setLinearDamping(0.05).setAngularDamping(0.6).setCanSleep(false).setCcdEnabled(true),
    );
    const hx = spec.width / 2 - 0.05, hy = 0.32, hz = spec.length / 2 - 0.05;
    const mass = 1350; // centro de masas bajo (relativo al collider) para que no vuelque
    physics.createCollider(
      R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(0, 0.62, 0).setMassProperties(mass, { x: 0, y: -0.3, z: 0.05 }, { x: 2400, y: 2550, z: 600 }, { x: 0, y: 0, z: 0, w: 1 }).setFriction(0.4).setRestitution(0.1)
        .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS),
      this.body,
    );
    this.controller = physics.createVehicleController(this.body);
    this.controller.indexUpAxis = 1;
    this.controller.setIndexForwardAxis = 2;
    const wr = spec.wheelRadius, rest = 0.3;
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      this.controller.addWheel({ x: sx * (spec.width / 2 - 0.15), y: wr + rest * 0.5, z: sz * spec.wheelbase / 2 }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, rest, wr);
    }
    for (let i = 0; i < 4; i++) {
      this.controller.setWheelSuspensionStiffness(i, 38);
      this.controller.setWheelSuspensionCompression(i, 3.2);
      this.controller.setWheelSuspensionRelaxation(i, 4.0);
      this.controller.setWheelMaxSuspensionTravel(i, 0.25);
      this.controller.setWheelMaxSuspensionForce(i, 60000);
      this.controller.setWheelFrictionSlip(i, 2.6);
      this.controller.setWheelSideFrictionStiffness(i, 1.0);
    }
  }

  update(dt: number, a: Actions | null) {
    const c = this.controller;
    this.body.resetForces(true); // en Rapier las fuerzas se acumulan entre pasos
    const v = this.body.linvel();
    const kmh = Math.abs(this.speed) * 3.6;
    const throttle = a?.throttle ?? 0, brakeIn = a?.brake ?? 0, handbrake = a?.handbrake ?? false;
    const steerIn = -(a?.moveX ?? 0);
    // dirección más suave a alta velocidad
    const maxSteer = THREE.MathUtils.lerp(0.6, 0.11, Math.min(kmh / 150, 1));
    this.steer = THREE.MathUtils.damp(this.steer, steerIn * maxSteer, steerIn === 0 ? 10 : 6, dt);
    c.setWheelSteering(0, this.steer);
    c.setWheelSteering(1, this.steer);
    // motor (tracción trasera) / freno / marcha atrás
    let engine = 0, brake = 0;
    const fwd = this.speed;
    if (throttle > 0.02) engine = throttle * (kmh < 200 ? 5200 * (1 - kmh / 240) + 900 : 0);
    if (brakeIn > 0.02) {
      if (fwd > 1.5) brake = brakeIn * 110;
      else engine = -brakeIn * 2600 * (kmh < 45 ? 1 : 0);
    }
    const useNitro = (a?.nitro ?? false) && this.nitro > 0 && throttle > 0.1;
    if (useNitro) { engine += 4500; this.nitro = Math.max(0, this.nitro - dt * 0.25); } else this.nitro = Math.min(1, this.nitro + dt * 0.04);
    for (let i = 0; i < 4; i++) {
      c.setWheelEngineForce(i, i >= 2 ? engine * 0.5 : engine * 0.12);
      c.setWheelBrake(i, brake * (i < 2 ? 0.6 : 0.4));
    }
    if (handbrake) { c.setWheelBrake(2, 30); c.setWheelBrake(3, 30); }
    if (!a) for (let i = 0; i < 4; i++) c.setWheelBrake(i, 40); // aparcado: freno de mano
    // agarre: el freno de mano suelta el eje trasero para derrapar
    const rearGrip = handbrake ? 0.55 : 1.35;
    for (let i = 0; i < 4; i++) c.setWheelFrictionSlip(i, (i < 2 ? 1.55 : rearGrip) * this.grip);
    // frenado de motor suave
    if (a && throttle < 0.02 && brakeIn < 0.02 && !handbrake) for (let i = 0; i < 4; i++) c.setWheelBrake(i, 1.2);
    this.braking = brakeIn > 0.05 && fwd > 0.5 || handbrake;
    c.updateVehicle(dt);
    this.speed = c.currentVehicleSpeed();
    // carga aerodinámica y estabilizador de guiñada (ayuda arcade)
    const q = this.body.rotation();
    this.quaternion.set(q.x, q.y, q.z, q.w);
    const down = Math.min(kmh * kmh * 0.12, 9000) * this.grip;
    this.body.addForce({ x: 0, y: -down, z: 0 }, true);
    const av = this.body.angvel();
    if (!handbrake && Math.abs(steerIn) < 0.1) this.body.setAngvel({ x: av.x, y: av.y * (1 - Math.min(dt * 2.5, 1)), z: av.z }, true);
    // detección de golpes (para cámara, vibración y sonido)
    const vel = new THREE.Vector3(v.x, v.y, v.z);
    const dv = vel.distanceTo(this.prevVel) / Math.max(dt, 1e-3);
    this.lastImpact = dv > 60 ? Math.min((dv - 60) / 200, 1) : 0;
    this.prevVel.copy(vel);
    const t = this.body.translation();
    this.position.set(t.x, t.y, t.z);
  }

  /** Actualiza el modelo 3D (en coordenadas de render). */
  sync(renderPos: THREE.Vector3, dt: number) {
    const vis = this.visual;
    vis.root.position.copy(renderPos);
    vis.root.quaternion.copy(this.quaternion);
    const c = this.controller;
    for (let i = 0; i < 4; i++) {
      const w = vis.wheels[i];
      const susp = c.wheelSuspensionLength(i) ?? 0.3;
      const conn = c.wheelChassisConnectionPointCs(i)!;
      w.position.y = conn.y - susp;
      w.rotation.y = i < 2 ? this.steer : 0;
      this.wheelSpin[i] += (this.speed / this.spec.wheelRadius) * dt;
      (w.children[0] as THREE.Object3D).rotation.x = this.wheelSpin[i];
    }
    vis.brakeMat.emissiveIntensity = this.braking ? 4 : 0.6;
  }

  forward(out = FWD) { return out.set(0, 0, 1).applyQuaternion(this.quaternion); }

  reset(x: number, y: number, z: number, heading: number) {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading);
    this.body.setTranslation({ x, y, z }, true);
    this.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }

  get headlightsOn() { return this.visual.headMat.emissiveIntensity > 1; }
  setHeadlights(on: boolean) { this.visual.headMat.emissiveIntensity = on ? 6 : 0.4; }
}
