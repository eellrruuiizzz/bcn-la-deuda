// Peatones y turistas por las aceras y calles peatonales reales. Huyen del peligro, caen si los
// atropellas o les pegas, y se levantan para salir corriendo. Máximo ~40 activos (GDD).
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { RoadGraph, samplePolyline, lanePts, type Lane } from './RoadGraph';
import { RoadKind, LAND_Y } from './constants';
import { CharacterModel, retargetClips } from '../player/CharacterModel';
import type { World } from './World';

const LOCALS = [0x3b3f46, 0x6b4f3a, 0x2c3e50, 0x7a7a72, 0x4a2c2a, 0x1f1f24, 0x5b6b4a, 0x8a6f55, 0x334455, 0x6a3d4a];
const TOURIST = [0xe8502e, 0x2fa3e0, 0xf2c14e, 0xffffff, 0x58c46b, 0xff7fb0, 0x9b6bd6];
const tmp = { x: 0, z: 0, dx: 0, dz: 0 };

export class Ped {
  lane!: Lane; pts!: number[]; len = 0; s = 0;
  offset = 0; speed = 1.3; baseSpeed = 1.3;
  x = 0; z = 0; yaw = 0;
  state: 'walk' | 'flee' | 'down' = 'walk';
  t = 0; fleeX = 0; fleeZ = 0;
  frame = 0;
  voz: string = 'hombre';
  constructor(readonly model: CharacterModel, readonly tourist: boolean, readonly stick: THREE.Object3D | null) {}
}

export class Pedestrians {
  readonly graph: RoadGraph;
  readonly peds: Ped[] = [];
  private pool: { model: CharacterModel; tourist: boolean; stick: THREE.Object3D | null }[] = [];
  readonly group = new THREE.Group();
  /** aviso al juego cuando alguien sale volando (para REP, policía, sonidos…) */
  onKnocked: ((p: Ped, byCar: boolean) => void) | null = null;
  onScared: ((p: Ped) => void) | null = null;

  private womanClips: THREE.AnimationClip[] = [];
  constructor(world: World, private gltf: GLTF, public max: number, private woman: GLTF | null = null) {
    if (woman) this.womanClips = retargetClips(woman, gltf);
    this.graph = new RoadGraph(world.roadsForMap, (k) => k <= RoadKind.Residential || k === RoadKind.Living || k === RoadKind.Pedestrian || k === RoadKind.Footway, true);
    world.root.add(this.group);
  }

  private makeModel(tourist: boolean) {
    const pal = tourist ? TOURIST : LOCALS;
    // la mitad de la gente con el modelo realista (texturas propias); el resto, maniquí teñido
    const realistic = this.woman && Math.random() < 0.5;
    const model = realistic
      ? new CharacterModel(this.woman!, null, 0.95 + Math.random() * 0.08, (window as unknown as { __noRetarget?: boolean }).__noRetarget ? [] : this.womanClips)
      : new CharacterModel(this.gltf, { body: pal[Math.floor(Math.random() * pal.length)], joints: tourist ? 0xe0b48a : 0x2a2a2a }, 0.92 + Math.random() * 0.14);
    if (realistic) { model.armFix = 0.8; model.footOffset = -0.09; }
    let stick: THREE.Object3D | null = null;
    if (tourist && Math.random() < 0.4) {
      // palo de selfie en la mano derecha
      const hand = model.bones.get('RightHand');
      if (hand) {
        stick = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 70, 5), new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.6, roughness: 0.4 }));
        stick.position.set(0, 35, 0);
        hand.add(stick);
      }
    }
    return { model, tourist, stick };
  }

  private spawn(fx: number, fz: number, minD: number, maxD: number, near?: Ped): Ped | null {
    const edges = this.graph.near(near ? near.x : fx, near ? near.z : fz, near ? 10 : maxD).filter((e) => e.len > 6);
    if (!edges.length) return null;
    for (let tries = 0; tries < 6; tries++) {
      const e = near ? near.lane.edge : edges[Math.floor(Math.random() * edges.length)];
      const lane: Lane = near ? near.lane : { edge: e, forward: Math.random() < 0.5 };
      const pts = lanePts(lane);
      const carRoad = e.kind <= RoadKind.Service;
      const side = Math.random() < 0.5 ? 1 : -1;
      const offset = near ? near.offset + (Math.random() - 0.5) * 1.2
        : carRoad ? side * (e.w / 2 + (e.w >= 7 ? 2.3 : 0.9)) : (Math.random() - 0.5) * Math.max(0, e.w - 1.2);
      const s = near ? Math.max(0, near.s - 0.8 - Math.random() * 1.5) : Math.random() * e.len;
      samplePolyline(pts, s, offset, tmp);
      const d = Math.hypot(tmp.x - fx, tmp.z - fz);
      if (!near && (d < minD || d > maxD)) continue;
      const tourist = near ? near.tourist : Math.random() < 0.25;
      let slot = this.pool.findIndex((p) => p.tourist === tourist);
      const m = slot >= 0 ? this.pool.splice(slot, 1)[0] : this.makeModel(tourist);
      const p = new Ped(m.model, m.tourist, m.stick);
      p.lane = lane; p.pts = pts; p.len = e.len; p.s = s; p.offset = offset;
      p.baseSpeed = p.speed = near ? near.baseSpeed : tourist ? 0.9 + Math.random() * 0.3 : 1.15 + Math.random() * 0.45;
      p.x = tmp.x; p.z = tmp.z; p.yaw = Math.atan2(tmp.dx, tmp.dz);
      p.voz = tourist ? 'turista' : ['hombre', 'hombre2', 'mujer', 'mayor'][Math.floor(Math.random() * 4)];
      p.model.fallT = -1;
      p.model.root.visible = true;
      this.group.add(p.model.root);
      this.peds.push(p);
      // los turistas van en grupo
      if (tourist && !near) for (let k = 0; k < 1 + Math.floor(Math.random() * 2); k++) this.spawn(fx, fz, 0, 999, p);
      return p;
    }
    return null;
  }

  private despawn(p: Ped) {
    this.group.remove(p.model.root);
    this.peds.splice(this.peds.indexOf(p), 1);
    if (this.pool.length < 20) this.pool.push({ model: p.model, tourist: p.tourist, stick: p.stick });
  }

  /** Coche del jugador (posición, velocidad y dirección) para atropellos y huidas. */
  update(dt: number, fx: number, fz: number, car: { x: number; z: number; vx: number; vz: number; speed: number } | null) {
    for (let i = 0; i < 2 && this.peds.length < this.max; i++) this.spawn(fx, fz, this.peds.length < this.max * 0.5 ? 12 : 45, 130);
    for (const p of [...this.peds]) {
      const d = Math.hypot(p.x - fx, p.z - fz);
      if (d > 160) { this.despawn(p); continue; }
      p.t += dt;
      if (p.state === 'down') {
        if (p.t > 5) { p.state = 'flee'; p.t = 0; p.model.fallT = -1; }
      } else if (car && car.speed > 2.5) {
        const rx = p.x - car.x, rz = p.z - car.z;
        const dist = Math.hypot(rx, rz);
        if (dist < 1.9) { this.knock(p, car.vx, car.vz, true); }
        else if (dist < 12 && car.speed > 7 && (rx * car.vx + rz * car.vz) > 0 && p.state === 'walk') { this.scare(p, car.x, car.z); }
      }
      if (p.state !== 'down') this.move(p, dt);
      // animar (lejos, con menos frecuencia)
      p.frame++;
      p.model.setShadow(d < 28);
      p.model.root.visible = d < 120;
      const every = d > 70 ? 4 : d > 35 ? 2 : 1;
      if (p.frame % every === 0) {
        if (p.state === 'down') p.model.play('idle', 0.1);
        else if (p.speed > 3) p.model.play('run', 0.2, p.speed / 6);
        else p.model.play('walk', 0.3, p.speed / 1.35);
        p.model.update(dt * every);
      }
      p.model.root.position.set(p.x, LAND_Y + 0.02, p.z);
      p.model.root.rotation.y = p.yaw;
    }
  }

  private move(p: Ped, dt: number) {
    if (p.state === 'flee') {
      p.speed = THREE.MathUtils.damp(p.speed, 4.6, 4, dt);
      const l = Math.hypot(p.fleeX, p.fleeZ) || 1;
      p.x += (p.fleeX / l) * p.speed * dt; p.z += (p.fleeZ / l) * p.speed * dt;
      const want = Math.atan2(p.fleeX, p.fleeZ);
      p.yaw += Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * Math.min(1, dt * 10);
      if (p.t > 6) { p.state = 'walk'; this.rejoin(p); }
      return;
    }
    p.speed = THREE.MathUtils.damp(p.speed, p.baseSpeed, 3, dt);
    p.s += p.speed * dt;
    if (p.s > p.len) {
      const node = p.lane.forward ? p.lane.edge.b : p.lane.edge.a;
      const outs = this.graph.outgoing(node, p.lane.edge);
      const next = outs[Math.floor(Math.random() * outs.length)];
      p.s -= p.len;
      if (next) {
        p.lane = next; p.pts = lanePts(next); p.len = next.edge.len;
        const carRoad = next.edge.kind <= RoadKind.Service;
        const side = Math.sign(p.offset) || 1;
        p.offset = carRoad ? side * (next.edge.w / 2 + (next.edge.w >= 7 ? 2.3 : 0.9)) : THREE.MathUtils.clamp(p.offset, -next.edge.w / 2 + 0.6, next.edge.w / 2 - 0.6);
      } else { p.lane = { edge: p.lane.edge, forward: !p.lane.forward }; p.pts = lanePts(p.lane); p.s = 0; }
    }
    samplePolyline(p.pts, p.s, p.offset, tmp);
    const dx = tmp.x - p.x, dz = tmp.z - p.z;
    // acercarse suavemente a la acera (tras huir o al cambiar de calle)
    const k = Math.min(1, dt * 3);
    p.x += dx * k; p.z += dz * k;
    if (dx * dx + dz * dz > 1e-5) {
      const want = Math.atan2(dx, dz);
      p.yaw += Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * Math.min(1, dt * 8);
    }
  }

  private rejoin(p: Ped) {
    // buscar la calle más cercana y seguir andando desde ahí
    const e = this.graph.near(p.x, p.z, 25)[0];
    if (!e) return;
    p.lane = { edge: e, forward: Math.random() < 0.5 }; p.pts = lanePts(p.lane); p.len = e.len; p.s = e.len * 0.5;
  }

  scare(p: Ped, fromX: number, fromZ: number) {
    if (p.state === 'down') return;
    p.state = 'flee'; p.t = 0;
    p.fleeX = p.x - fromX; p.fleeZ = p.z - fromZ;
    this.onScared?.(p);
  }

  knock(p: Ped, vx: number, vz: number, byCar: boolean) {
    if (p.state === 'down') return;
    p.state = 'down'; p.t = 0;
    p.model.fallT = 0;
    const l = Math.hypot(vx, vz) || 1;
    const push = byCar ? Math.min(6, l * 0.35) : 0.8;
    p.x += (vx / l) * push; p.z += (vz / l) * push;
    p.yaw = Math.atan2(-vx, -vz);
    p.fleeX = vx; p.fleeZ = vz;
    this.onKnocked?.(p, byCar);
    // los de alrededor se asustan
    for (const o of this.peds) if (o !== p && (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < 200) this.scare(o, p.x, p.z);
  }

  /** Puñetazo de Izan: golpea a quien esté delante. */
  punch(x: number, z: number, dx: number, dz: number): Ped | null {
    for (const p of this.peds) {
      const rx = p.x - x, rz = p.z - z;
      const ahead = rx * dx + rz * dz, lat = Math.abs(rx * dz - rz * dx);
      if (ahead > 0.2 && ahead < 1.5 && lat < 0.8) { this.knock(p, dx, dz, false); return p; }
    }
    return null;
  }

  /** Obstáculos para que los coches frenen. */
  obstacles(out: { x: number; z: number; r: number }[]) { for (const p of this.peds) out.push({ x: p.x, z: p.z, r: 0.4 }); }

  /** Un peatón sale del coche robado y huye. */
  ejectDriver(x: number, z: number, fromX: number, fromZ: number): Ped | null {
    const p = this.spawn(x, z, 0, 40);
    if (!p) return null;
    p.x = x; p.z = z;
    this.scare(p, fromX, fromZ);
    return p;
  }
}
