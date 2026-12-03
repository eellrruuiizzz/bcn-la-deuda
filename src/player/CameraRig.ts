// Cámaras como en GTA: tercera persona cerca/media/lejos, primera persona opcional y cinemática
// (mantener touchpad). Recuerda la elegida. Evita atravesar edificios con un rayo de Rapier.
import * as THREE from 'three';
import type RAPIER_T from '@dimforge/rapier3d-compat';
import { R } from '../core/physics';
import type { Car } from '../vehicles/Car';
import type { Actions } from '../core/input';

export type CamMode = 'cerca' | 'media' | 'lejos' | 'primera';
const MODES: CamMode[] = ['cerca', 'media', 'lejos', 'primera'];
const DIST: Record<CamMode, [number, number]> = { cerca: [5.2, 1.7], media: [7.2, 2.3], lejos: [11, 3.6], primera: [0, 0] };

export class CameraRig {
  mode: CamMode = (localStorage.getItem('bcn.cam.coche') as CamMode) || 'media';
  /** posición de la cámara en mundo */
  readonly pos = new THREE.Vector3();
  readonly look = new THREE.Vector3();
  private yawOff = 0;
  private pitchOff = 0.08;
  private idle = 0;
  private shake = 0;
  private cineT = 0;
  private cineShot = 0;
  free: { pos: THREE.Vector3; yaw: number; pitch: number } | null = null;
  /** cámara a pie: orientación libre controlada por el jugador */
  footMode: CamMode = (localStorage.getItem('bcn.cam.pie') as CamMode) || 'cerca';
  footYaw = 0;
  footPitch = 0.12;

  constructor(readonly camera: THREE.PerspectiveCamera, private physics: RAPIER_T.World) {}

  cycle(onFoot = false) {
    if (onFoot) {
      this.footMode = MODES[(MODES.indexOf(this.footMode) + 1) % MODES.length];
      localStorage.setItem('bcn.cam.pie', this.footMode);
      return;
    }
    this.mode = MODES[(MODES.indexOf(this.mode) + 1) % MODES.length];
    localStorage.setItem('bcn.cam.coche', this.mode);
  }

  /** Cámara a pie: sobre el hombro derecho, órbita libre. */
  updateFoot(dt: number, p: { position: THREE.Vector3; heading: number; speed: number }, a: Actions, exclude: RAPIER_T.Collider) {
    if (this.free) { this.update(dt, null as unknown as Car, a, false); return; }
    this.footYaw -= a.camX;
    this.footPitch = THREE.MathUtils.clamp(this.footPitch + a.camY, -0.5, 1.1);
    const head = p.position.clone().add(new THREE.Vector3(0, 1.6, 0));
    const fwd = new THREE.Vector3(Math.sin(this.footYaw), 0, Math.cos(this.footYaw));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    if (this.footMode === 'primera') {
      this.pos.copy(head).addScaledVector(fwd, 0.15);
      this.look.copy(this.pos).addScaledVector(fwd, 10).setY(this.pos.y - Math.sin(this.footPitch) * 10 + 1.2);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 72, 4, dt);
      this.camera.updateProjectionMatrix();
      return;
    }
    const dist = this.footMode === 'cerca' ? 2.9 : this.footMode === 'media' ? 4.3 : 6.5;
    const shoulder = this.footMode === 'cerca' ? 0.5 : 0.25;
    const target = head.clone().addScaledVector(right, shoulder);
    const desired = target.clone()
      .addScaledVector(fwd, -dist * Math.cos(this.footPitch))
      .add(new THREE.Vector3(0, Math.sin(this.footPitch) * dist, 0));
    const dir = desired.clone().sub(target);
    const len = dir.length();
    dir.normalize();
    const hit = this.physics.castRay(new R.Ray(target, dir), len, true, undefined, undefined, exclude);
    if (hit && hit.timeOfImpact < len) desired.copy(target).addScaledVector(dir, Math.max(hit.timeOfImpact - 0.25, 0.4));
    if (this.pos.distanceToSquared(desired) > 900) this.pos.copy(desired); // teletransporte / primer fotograma
    else this.pos.lerp(desired, 1 - Math.exp(-dt * 18));
    this.look.copy(target).addScaledVector(fwd, 4);
    const fov = 60 + Math.min(p.speed, 7) * 1.2;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, fov, 4, dt);
    this.camera.updateProjectionMatrix();
  }

  addShake(v: number) { this.shake = Math.min(1, this.shake + v); }

  update(dt: number, car: Car, a: Actions, cinematic: boolean) {
    if (this.free) {
      const f = this.free;
      this.pos.copy(f.pos);
      this.look.set(f.pos.x + Math.sin(f.yaw) * Math.cos(f.pitch), f.pos.y + Math.sin(f.pitch), f.pos.z + Math.cos(f.yaw) * Math.cos(f.pitch));
      this.camera.fov = 60;
      this.camera.updateProjectionMatrix();
      return;
    }
    const kmh = Math.abs(car.speed) * 3.6;
    const fwd = car.forward(new THREE.Vector3());
    const heading = Math.atan2(fwd.x, fwd.z);
    if (Math.abs(a.camX) + Math.abs(a.camY) > 0.0005) { this.yawOff -= a.camX; this.pitchOff = THREE.MathUtils.clamp(this.pitchOff + a.camY, -0.25, 0.9); this.idle = 0; }
    else { this.idle += dt; if (this.idle > 1.6) { this.yawOff = THREE.MathUtils.damp(this.yawOff, 0, 3, dt); this.pitchOff = THREE.MathUtils.damp(this.pitchOff, 0.08, 2, dt); } }
    const back = a.lookBack ? Math.PI : 0;
    let fov = 62 + Math.min(kmh, 220) * 0.07;
    const target = car.position.clone().add(new THREE.Vector3(0, 1.25, 0));

    if (cinematic) {
      this.cineT += dt;
      if (this.cineT > 4) { this.cineT = 0; this.cineShot = (this.cineShot + 1) % 3; }
      const right = new THREE.Vector3(fwd.z, 0, -fwd.x);
      const shots = [
        target.clone().addScaledVector(right, 4.5).addScaledVector(fwd, 1.5).setY(car.position.y + 0.6),
        target.clone().addScaledVector(fwd, 9).setY(car.position.y + 0.35),
        target.clone().addScaledVector(fwd, -16).addScaledVector(right, -8).setY(car.position.y + 6),
      ];
      this.pos.lerp(shots[this.cineShot], this.cineT < dt * 1.5 ? 1 : 1 - Math.exp(-dt * 2));
      this.look.copy(target);
      fov = 45;
    } else if (this.mode === 'primera') {
      const seat = new THREE.Vector3(-0.36, 1.12, 0.05).applyQuaternion(car.quaternion).add(car.position);
      this.pos.copy(seat);
      const yaw = heading + this.yawOff + back;
      this.look.set(seat.x + Math.sin(yaw) * 10, seat.y - 0.6 + this.pitchOff * 3, seat.z + Math.cos(yaw) * 10);
      fov = 70;
    } else {
      const [d0, h0] = DIST[this.mode];
      const dist = d0 + Math.min(kmh, 200) * 0.012;
      const yaw = heading + this.yawOff + back;
      const pitch = this.pitchOff;
      const desired = new THREE.Vector3(
        target.x - Math.sin(yaw) * dist * Math.cos(pitch),
        target.y + h0 - 1.25 + Math.sin(pitch) * dist,
        target.z - Math.cos(yaw) * dist * Math.cos(pitch),
      );
      // colisión con edificios
      const dir = desired.clone().sub(target);
      const len = dir.length();
      dir.normalize();
      const hit = this.physics.castRay(new R.Ray(target, dir), len, true, undefined, undefined, undefined, car.body);
      if (hit && hit.timeOfImpact < len) desired.copy(target).addScaledVector(dir, Math.max(hit.timeOfImpact - 0.35, 1));
      const k = 1 - Math.exp(-dt * (a.lookBack ? 30 : 9));
      if (this.pos.distanceToSquared(desired) > 900) this.pos.copy(desired);
      this.pos.lerp(desired, k);
      this.look.copy(target).addScaledVector(fwd, 2.5);
    }
    if (this.shake > 0) {
      const s = this.shake * 0.35;
      this.pos.x += (Math.random() - 0.5) * s; this.pos.y += (Math.random() - 0.5) * s; this.pos.z += (Math.random() - 0.5) * s;
      this.shake = Math.max(0, this.shake - dt * 2.5);
    }
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, fov, 3, dt);
    this.camera.updateProjectionMatrix();
  }

  /** Orientación de la cámara para el minimapa (radianes, 0 = mirando al norte). */
  get yaw() { return Math.atan2(this.look.x - this.pos.x, this.look.z - this.pos.z); }
}
