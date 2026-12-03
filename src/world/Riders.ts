// Motos de reparto, bicis de alquiler y patinetes eléctricos circulando. Las motos van por la calzada
// y respetan los semáforos; bicis y patinetes van por los carriles bici reales (y los patinetes,
// fieles a la sátira de la GDD, a veces se saltan el rojo). Si los atropellas, el conductor cae.
import * as THREE from 'three';
import type RAPIER_T from '@dimforge/rapier3d-compat';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { R } from '../core/physics';
import { RoadGraph, samplePolyline, lanePts, type Lane } from './RoadGraph';
import { RoadKind, LAND_Y } from './constants';
import { buildTwoWheel, type TwoWheelKind, type TwoWheelVisual } from '../vehicles/TwoWheelModels';
import { CharacterModel } from '../player/CharacterModel';
import type { Traffic, Obstacle } from './Traffic';
import type { World } from './World';

const tmp = { x: 0, z: 0, dx: 0, dz: 0 };
const SPEED: Record<TwoWheelKind, number> = { moto: 12, bici: 4.8, patinete: 6.5 };

export class Rider {
  lane!: Lane; pts!: number[]; len = 0; s = 0; offset = 0; speed = 0;
  x = 0; z = 0; yaw = 0;
  fallen = 0;
  lean = 0;
  constructor(readonly kind: TwoWheelKind, readonly vis: TwoWheelVisual, readonly person: CharacterModel, readonly body: RAPIER_T.RigidBody, readonly root: THREE.Group) {}
}

export class Riders {
  readonly bikeGraph: RoadGraph;
  readonly list: Rider[] = [];
  readonly group = new THREE.Group();
  onHit: ((r: Rider) => void) | null = null;

  constructor(world: World, private physics: RAPIER_T.World, private gltf: GLTF, private traffic: Traffic, public max: number) {
    this.bikeGraph = new RoadGraph(world.roadsForMap, (k) => k === RoadKind.Cycleway || k === RoadKind.Residential || k === RoadKind.Living, true);
    world.root.add(this.group);
  }

  private spawn(fx: number, fz: number) {
    const r = Math.random();
    const kind: TwoWheelKind = r < 0.45 ? 'moto' : r < 0.7 ? 'bici' : 'patinete';
    const graph = kind === 'moto' ? this.traffic.graph : this.bikeGraph;
    const edges = graph.near(fx, fz, 180).filter((e) => e.len > 12 && (kind !== 'moto' || e.kind !== RoadKind.Service));
    if (!edges.length) return;
    const e = edges[Math.floor(Math.random() * edges.length)];
    const lane: Lane = { edge: e, forward: e.oneway ? true : Math.random() < 0.5 };
    const pts = lanePts(lane);
    const s = Math.random() * e.len;
    const offset = e.kind === RoadKind.Cycleway ? 0.45 : Math.max(0.4, e.w / 2 - 0.9);
    samplePolyline(pts, s, offset, tmp);
    const d = Math.hypot(tmp.x - fx, tmp.z - fz);
    if (d < 35 || d > 180) return;
    const color = kind === 'bici' ? 0xc8202a : kind === 'moto' ? [0x222222, 0xdddddd, 0x8a1c1c, 0x1d3a5a][Math.floor(Math.random() * 4)] : 0x111111;
    const vis = buildTwoWheel(kind, color);
    const person = new CharacterModel(this.gltf, { body: [0x2b2b30, 0x3a4a5a, 0x5a3a2a, 0xe8e8e8, 0x44663a][Math.floor(Math.random() * 5)], joints: 0x2a2a2a }, 0.95);
    if (kind === 'moto') {
      // casco
      const head = person.bones.get('Head');
      if (head) { const h = new THREE.Mesh(new THREE.SphereGeometry(14, 10, 8), new THREE.MeshPhysicalMaterial({ color: 0xffffff * Math.random() | 0, clearcoat: 1, roughness: 0.3 })); h.position.y = 9; head.add(h); }
    }
    person.root.position.y = vis.seatY - (vis.standing ? 0 : 0.92);
    const root = new THREE.Group();
    root.add(vis.root, person.root);
    this.group.add(root);
    const body = this.physics.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(tmp.x, LAND_Y, tmp.z));
    this.physics.createCollider(R.ColliderDesc.cuboid(0.3, 0.7, 0.8).setTranslation(0, 0.7, 0), body);
    const rd = new Rider(kind, vis, person, body, root);
    rd.lane = lane; rd.pts = pts; rd.len = e.len; rd.s = s; rd.offset = offset; rd.speed = SPEED[kind] * 0.8;
    rd.x = tmp.x; rd.z = tmp.z; rd.yaw = Math.atan2(tmp.dx, tmp.dz);
    this.list.push(rd);
  }

  private remove(r: Rider) {
    this.physics.removeRigidBody(r.body);
    this.group.remove(r.root);
    r.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh) m.geometry.dispose(); });
    this.list.splice(this.list.indexOf(r), 1);
  }

  obstacles(out: Obstacle[]) { for (const r of this.list) out.push({ x: r.x, z: r.z, r: 0.5 }); }

  update(dt: number, fx: number, fz: number, obstacles: Obstacle[], car: { x: number; z: number; vx: number; vz: number; speed: number } | null) {
    if (this.list.length < this.max && Math.random() < 0.3) this.spawn(fx, fz);
    for (const r of [...this.list]) {
      if (Math.hypot(r.x - fx, r.z - fz) > 230) { this.remove(r); continue; }
      if (r.fallen > 0) {
        // en el suelo: la moto tumbada; el conductor se levanta y se va andando (lo gestiona Pedestrians)
        r.fallen += dt;
        r.vis.root.rotation.z = Math.min(Math.PI / 2 - 0.15, r.fallen * 6);
        if (r.fallen > 25) this.remove(r);
        continue;
      }
      // atropello
      if (car && car.speed > 3 && (r.x - car.x) ** 2 + (r.z - car.z) ** 2 < 2.6) {
        r.fallen = 0.01;
        r.person.root.visible = false;
        this.onHit?.(r);
        continue;
      }
      let vmax = SPEED[r.kind];
      const remain = r.len - r.s;
      const node = r.lane.forward ? r.lane.edge.b : r.lane.edge.a;
      if (r.kind === 'moto' || (r.kind === 'bici')) {
        samplePolyline(r.pts, r.len, 0, tmp);
        if (this.traffic.lightState(node, tmp.dx, tmp.dz) !== 'g') {
          const stopAt = remain - Math.max(5, r.lane.edge.w * 0.5 + 3);
          if (stopAt > -1) vmax = Math.min(vmax, Math.sqrt(Math.max(0, 8 * Math.max(0, stopAt - 0.5))));
        }
      }
      const fxd = Math.sin(r.yaw), fzd = Math.cos(r.yaw);
      let gap = Infinity;
      const consider = (ox: number, oz: number, rad: number) => {
        const rx = ox - r.x, rz = oz - r.z;
        const ahead = rx * fxd + rz * fzd;
        if (ahead <= 0 || ahead > 6 + r.speed * 1.4) return;
        if (Math.abs(rx * fzd - rz * fxd) < 0.9 + rad) gap = Math.min(gap, ahead - 1.6 - rad);
      };
      for (const c of this.traffic.cars) consider(c.x, c.z, 1);
      for (const o of obstacles) consider(o.x, o.z, o.r);
      if (gap < Infinity) vmax = Math.min(vmax, Math.sqrt(Math.max(0, 10 * Math.max(0, gap - 0.5))));
      r.speed += Math.max(-6 * dt, Math.min(2.2 * dt, vmax - r.speed));
      r.s += r.speed * dt;
      if (r.s > r.len) {
        const graph = r.kind === 'moto' ? this.traffic.graph : this.bikeGraph;
        const outs = graph.outgoing(node, r.lane.edge);
        if (!outs.length) { this.remove(r); continue; }
        const n = outs[Math.floor(Math.random() * outs.length)];
        r.s -= r.len; r.lane = n; r.pts = lanePts(n); r.len = n.edge.len;
        r.offset = n.edge.kind === RoadKind.Cycleway ? 0.45 : Math.max(0.4, n.edge.w / 2 - 0.9);
      }
      samplePolyline(r.pts, r.s, r.offset, tmp);
      const want = Math.atan2(tmp.x - r.x, tmp.z - r.z);
      let diff = 0;
      if ((tmp.x - r.x) ** 2 + (tmp.z - r.z) ** 2 > 1e-5) {
        diff = Math.atan2(Math.sin(want - r.yaw), Math.cos(want - r.yaw));
        r.yaw += diff * Math.min(1, dt * 6);
      }
      // inclinación en curva
      r.lean = THREE.MathUtils.damp(r.lean, THREE.MathUtils.clamp(-diff * r.speed * 0.25, -0.45, 0.45), 5, dt);
      const k = Math.min(1, dt * 4);
      r.x += (tmp.x - r.x) * k; r.z += (tmp.z - r.z) * k;
      r.body.setNextKinematicTranslation({ x: r.x, y: LAND_Y, z: r.z });
      r.root.position.set(r.x, LAND_Y, r.z);
      r.root.rotation.set(0, r.yaw, 0);
      r.vis.root.rotation.z = r.lean;
      r.person.root.rotation.z = r.lean;
      for (const w of r.vis.wheels) (w.children[0] as THREE.Object3D).rotation.x += (r.speed / 0.3) * dt;
      // pose del conductor: sentado (moto/bici) o de pie (patinete)
      r.person.play('idle', 0);
      r.person.update(dt);
      this.pose(r);
    }
  }

  private pose(r: Rider) {
    const b = r.person.bones;
    const set = (n: string, x: number, y = 0, z = 0) => { const bone = b.get(n); if (bone) { bone.rotation.x += x; bone.rotation.y += y; bone.rotation.z += z; } };
    if (!r.vis.standing) {
      set('LeftUpLeg', -1.35); set('RightUpLeg', -1.35);
      set('LeftLeg', 1.35); set('RightLeg', 1.35);
      if (r.kind === 'bici') { const p = performance.now() * 0.006 * r.speed; set('LeftUpLeg', Math.sin(p) * 0.35); set('RightUpLeg', -Math.sin(p) * 0.35); }
    }
    set('Spine', 0.25);
    set('LeftArm', -0.9, 0, 0.6); set('RightArm', -0.9, 0, -0.6);
    set('LeftForeArm', 0, 0, 0.5); set('RightForeArm', 0, 0, -0.5);
  }
}
