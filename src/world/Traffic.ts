// Tráfico: coches que circulan por su carril (por la derecha) y en el sentido real de cada calle,
// paran en los semáforos en rojo, guardan distancia, frenan ante peatones y quedan "siniestrados"
// si los embistes. Máximo de unos 30 activos alrededor del jugador (GDD).
import * as THREE from 'three';
import type RAPIER_T from '@dimforge/rapier3d-compat';
import { R } from '../core/physics';
import { RoadGraph, samplePolyline, lanePts, type Lane, type GEdge } from './RoadGraph';
import { RoadKind, LAND_Y } from './constants';
import { buildCarModel, CAR_SPECS, type CarSpec } from '../vehicles/CarModel';
import type { World } from './World';

const COLORS = [0xc8c8c8, 0xeeeeee, 0x111214, 0x5a5d61, 0x1c2b44, 0x8b1a1a, 0x9aa3a8, 0x2e3a2c, 0xd9d4c8, 0x203048];
const SPEED: Record<number, number> = { [RoadKind.Motorway]: 21, [RoadKind.Primary]: 14, [RoadKind.Secondary]: 13, [RoadKind.Tertiary]: 11, [RoadKind.Residential]: 8.3, [RoadKind.Service]: 5, [RoadKind.Living]: 5 };
const tmp = { x: 0, z: 0, dx: 0, dz: 0 };
const tmp2 = { x: 0, z: 0, dx: 0, dz: 0 };

export interface Obstacle { x: number; z: number; r: number }

export class NpcCar {
  lane!: Lane; pts!: number[]; len = 0;
  next: Lane | null = null; nextPts: number[] = []; nextLen = 0;
  s = 0; offset = 0; speed = 0;
  x = 0; z = 0; yaw = 0;
  crashed = 0; // segundos que lleva parado tras un golpe
  dynamic = false;
  honk = 0;
  constructor(readonly root: THREE.Group, readonly body: RAPIER_T.RigidBody, readonly collider: RAPIER_T.Collider, readonly spec: CarSpec, readonly color: number, readonly wheels: THREE.Object3D[], readonly paint: THREE.Material) {}
}

interface Light { node: number; phase: number; axis: number }

export class Traffic {
  readonly graph: RoadGraph;
  readonly cars: NpcCar[] = [];
  private templates: { root: THREE.Group; head: THREE.MeshStandardMaterial }[] = [];
  private lights = new Map<number, Light>();
  private signalViz: { x: number; z: number; node: number; dirX: number; dirZ: number }[] = [];
  private bulbs: THREE.InstancedMesh;
  private bulbColors: Float32Array;
  private time = 0;
  readonly group = new THREE.Group();
  max: number;
  onHonk: ((c: NpcCar) => void) | null = null;

  constructor(world: World, private physics: RAPIER_T.World, maxCars: number) {
    this.max = maxCars;
    this.graph = new RoadGraph(world.roadsForMap, RoadGraph.isCarRoad);
    for (const s of CAR_SPECS) { const v = buildCarModel(s); this.templates.push({ root: v.root, head: v.headMat }); }
    world.root.add(this.group);
    // semáforos: cada farola-semáforo de OSM se asocia al cruce más cercano
    const sig = world.signals;
    for (let i = 0; i < sig.length; i += 2) {
      const x = sig[i], z = sig[i + 1];
      let best = -1, bd = 900;
      let dirX = 1, dirZ = 0;
      for (const e of this.graph.near(x, z, 30)) {
        for (const n of [e.a, e.b]) {
          const nd = this.graph.nodes[n];
          if (nd.edges.length < 3) continue;
          const d = (nd.x - x) ** 2 + (nd.z - z) ** 2;
          if (d < bd) { bd = d; best = n; }
        }
      }
      if (best < 0) continue;
      // dirección de la calle más próxima al semáforo (la que regula)
      let ed = Infinity;
      for (const e of this.graph.near(x, z, 20)) {
        for (let j = 2; j < e.pts.length; j += 2) {
          const ax = e.pts[j - 2], az = e.pts[j - 1], bx = e.pts[j], bz = e.pts[j + 1];
          const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
          const d = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2;
          if (d < ed) { ed = d; const l = Math.sqrt(l2); dirX = dx / l; dirZ = dz / l; }
        }
      }
      if (!this.lights.has(best)) {
        const nd = this.graph.nodes[best];
        const e0 = this.graph.edges[nd.edges[0]];
        const ex = e0.a === best ? e0.pts[2] - e0.pts[0] : e0.pts[e0.pts.length - 4] - e0.pts[e0.pts.length - 2];
        const ez = e0.a === best ? e0.pts[3] - e0.pts[1] : e0.pts[e0.pts.length - 3] - e0.pts[e0.pts.length - 1];
        this.lights.set(best, { node: best, phase: (best * 7.31) % 30, axis: Math.atan2(ex, ez) });
        nd.light = best;
      }
      this.signalViz.push({ x, z, node: best, dirX, dirZ });
    }
    // bombillas: rojo, ámbar, verde por semáforo
    const g = new THREE.SphereGeometry(0.1, 8, 6);
    const n = this.signalViz.length * 3;
    this.bulbs = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ toneMapped: false }), Math.max(1, n));
    this.bulbColors = new Float32Array(Math.max(1, n) * 3);
    const m = new THREE.Matrix4();
    this.signalViz.forEach((s, i) => {
      for (let k = 0; k < 3; k++) { m.makeTranslation(s.x, LAND_Y + 3.65 - k * 0.27, s.z); this.bulbs.setMatrixAt(i * 3 + k, m); }
    });
    this.bulbs.instanceColor = new THREE.InstancedBufferAttribute(this.bulbColors, 3);
    this.bulbs.frustumCulled = false;
    world.root.add(this.bulbs);
  }

  setNight(night: number) { for (const t of this.templates) t.head.emissiveIntensity = night > 0.5 ? 6 : 0.4; }

  /** Estado del semáforo para quien llega al nodo con dirección (dx,dz): 'g' verde, 'a' ámbar, 'r' rojo. */
  lightState(node: number, dx: number, dz: number): 'g' | 'a' | 'r' {
    const L = this.lights.get(node);
    if (!L) return 'g';
    const ang = Math.atan2(dx, dz);
    const groupA = Math.abs(Math.cos(ang - L.axis)) > 0.707;
    const t = (this.time + L.phase) % 30;
    if (groupA) return t < 12 ? 'g' : t < 15 ? 'a' : 'r';
    return t >= 16 && t < 28 ? 'g' : t >= 28 ? 'a' : 'r';
  }

  private pickNext(c: NpcCar) {
    const node = c.lane.forward ? c.lane.edge.b : c.lane.edge.a;
    const outs = this.graph.outgoing(node, c.lane.edge);
    if (!outs.length) { c.next = null; return; }
    // preferir seguir recto
    const ex = c.pts[c.pts.length - 2] - c.pts[c.pts.length - 4], ez = c.pts[c.pts.length - 1] - c.pts[c.pts.length - 3];
    const el = Math.hypot(ex, ez) || 1;
    const scored = outs.map((l) => {
      const p = lanePts(l);
      const dx = p[2] - p[0], dz = p[3] - p[1], dl = Math.hypot(dx, dz) || 1;
      return { l, p, score: (ex * dx + ez * dz) / (el * dl) + Math.random() * 1.2 };
    }).sort((a, b) => b.score - a.score);
    c.next = scored[0].l; c.nextPts = scored[0].p; c.nextLen = scored[0].l.edge.len;
  }

  private laneOffset(e: GEdge) {
    const n = e.lanes;
    if (e.oneway) { const i = Math.floor(Math.random() * n); return -e.w / 2 + (i + 0.5) * e.w / n; }
    const m = Math.max(1, Math.floor(n / 2));
    const i = Math.floor(Math.random() * m);
    return Math.min((i + 0.5) * (e.w / 2) / m, e.w / 2 - 1);
  }

  private spawn(fx: number, fz: number, minD: number, maxD: number): boolean {
    const edges = this.graph.near(fx, fz, maxD).filter((e) => e.len > 15 && e.kind !== RoadKind.Service);
    if (!edges.length) return false;
    for (let tries = 0; tries < 6; tries++) {
      const e = edges[Math.floor(Math.random() * edges.length)];
      const forward = e.oneway ? true : Math.random() < 0.5;
      const lane: Lane = { edge: e, forward };
      const pts = lanePts(lane);
      const s = Math.random() * e.len;
      const off = this.laneOffset(e);
      samplePolyline(pts, s, off, tmp);
      const d = Math.hypot(tmp.x - fx, tmp.z - fz);
      if (d < minD || d > maxD) continue;
      if (this.cars.some((c) => (c.x - tmp.x) ** 2 + (c.z - tmp.z) ** 2 < 144)) continue;
      const specIdx = Math.random() < 0.18 ? 4 : [0, 0, 1, 1, 3, 0, 1][Math.floor(Math.random() * 7)];
      const spec = CAR_SPECS[specIdx];
      const color = specIdx === 4 ? spec.color : COLORS[Math.floor(Math.random() * COLORS.length)];
      const root = this.templates[specIdx].root.clone(true);
      const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.15, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05 });
      const srcPaint = (this.templates[specIdx].root.children[0].children[0] as THREE.Mesh).material;
      root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.material === srcPaint) m.material = paint; if (m.isMesh) m.castShadow = true; });
      const body = this.physics.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(tmp.x, LAND_Y, tmp.z));
      const col = this.physics.createCollider(R.ColliderDesc.cuboid(spec.width / 2 - 0.05, 0.6, spec.length / 2 - 0.05).setTranslation(0, 0.7, 0)
        .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(2000), body);
      const c = new NpcCar(root, body, col, spec, color, root.children.slice(1, 5), paint);
      c.lane = lane; c.pts = pts; c.len = e.len; c.s = s; c.offset = off;
      c.speed = (SPEED[e.kind] ?? 8) * 0.8;
      c.x = tmp.x; c.z = tmp.z; c.yaw = Math.atan2(tmp.dx, tmp.dz);
      this.pickNext(c);
      this.group.add(root);
      this.cars.push(c);
      return true;
    }
    return false;
  }

  remove(c: NpcCar) {
    this.physics.removeRigidBody(c.body);
    this.group.remove(c.root);
    c.paint.dispose();
    this.cars.splice(this.cars.indexOf(c), 1);
  }

  byCollider(handle: number) { return this.cars.find((c) => c.collider.handle === handle); }

  /** Golpe fuerte: el coche pasa a ser dinámico (se le puede empujar) y se queda parado. */
  crash(c: NpcCar) {
    if (c.dynamic) return;
    c.dynamic = true;
    c.crashed = 0.01;
    c.honk = 1.5;
    c.body.setBodyType(R.RigidBodyType.Dynamic, true);
    c.collider.setMass(1300);
    c.body.setEnabledRotations(false, true, false, true);
    c.body.setLinearDamping(1.2);
    c.body.setAngularDamping(2);
  }

  update(dt: number, fx: number, fz: number, obstacles: Obstacle[]) {
    this.time += dt;
    // mantener la población
    for (let i = 0; i < 2 && this.cars.length < this.max; i++) this.spawn(fx, fz, this.cars.length < this.max * 0.5 ? 30 : 110, 260);
    for (const c of [...this.cars]) {
      const d = Math.hypot(c.x - fx, c.z - fz);
      if (d > 320) { this.remove(c); continue; }
      if (c.dynamic) {
        const t = c.body.translation(), q = c.body.rotation();
        c.x = t.x; c.z = t.z;
        c.root.position.set(t.x, t.y, t.z);
        c.root.quaternion.set(q.x, q.y, q.z, q.w);
        c.crashed += dt;
        continue;
      }
      // velocidad objetivo
      let vmax = SPEED[c.lane.edge.kind] ?? 8;
      const remain = c.len - c.s;
      if (c.next && remain < 18) {
        const ex = c.pts[c.pts.length - 2] - c.pts[c.pts.length - 4], ez = c.pts[c.pts.length - 1] - c.pts[c.pts.length - 3];
        const nx = c.nextPts[2] - c.nextPts[0], nz = c.nextPts[3] - c.nextPts[1];
        const cos = (ex * nx + ez * nz) / ((Math.hypot(ex, ez) || 1) * (Math.hypot(nx, nz) || 1));
        if (cos < 0.85) vmax = Math.min(vmax, 4 + 6 * Math.max(0, cos));
      }
      // semáforo
      const node = c.lane.forward ? c.lane.edge.b : c.lane.edge.a;
      samplePolyline(c.pts, c.len, 0, tmp2);
      const st = this.lightState(node, tmp2.dx, tmp2.dz);
      if (st !== 'g') {
        const stopAt = remain - Math.max(6, c.lane.edge.w * 0.5 + 4);
        if (stopAt > -1.5 && (st === 'r' || stopAt > c.speed * 1.2)) vmax = Math.min(vmax, Math.sqrt(Math.max(0, 2 * 5 * Math.max(0, stopAt - 0.5))));
      }
      // distancia con lo que tenga delante (otros coches, el jugador, peatones)
      const fxd = Math.sin(c.yaw), fzd = Math.cos(c.yaw);
      const look = 8 + c.speed * 1.6;
      let gap = Infinity;
      const consider = (ox: number, oz: number, r: number) => {
        const rx = ox - c.x, rz = oz - c.z;
        const ahead = rx * fxd + rz * fzd;
        if (ahead <= 0 || ahead > look) return;
        const lat = Math.abs(rx * fzd - rz * fxd);
        if (lat < 1.4 + r) gap = Math.min(gap, ahead - 2.6 - r);
      };
      for (const o of this.cars) if (o !== c) consider(o.x, o.z, 1);
      for (const o of obstacles) consider(o.x, o.z, o.r);
      if (gap < Infinity) vmax = Math.min(vmax, Math.sqrt(Math.max(0, 2 * 6 * Math.max(0, gap - 1))));
      if (gap < 3 && c.speed < 1 && c.honk <= 0 && Math.random() < 0.004) { c.honk = 4; this.onHonk?.(c); }
      c.honk -= dt;
      const acc = vmax > c.speed ? 2.6 : 7;
      c.speed += Math.max(-acc * dt, Math.min(acc * dt, vmax - c.speed));
      c.s += c.speed * dt;
      if (c.s > c.len) {
        if (!c.next) { this.remove(c); continue; }
        c.s -= c.len;
        c.lane = c.next; c.pts = c.nextPts; c.len = c.nextLen;
        c.offset = this.laneOffset(c.lane.edge);
        this.pickNext(c);
      }
      // posición con curva suave entre carriles
      samplePolyline(c.pts, c.s, c.offset, tmp);
      let px = tmp.x, pz = tmp.z;
      const R6 = 6;
      if (c.next && c.len - c.s < R6) {
        samplePolyline(c.nextPts, 0, c.offset, tmp2);
        const t = (R6 - (c.len - c.s)) / (2 * R6);
        px = THREE.MathUtils.lerp(px, tmp2.x, t); pz = THREE.MathUtils.lerp(pz, tmp2.z, t);
      }
      const dyaw = Math.atan2(px - c.x, pz - c.z);
      if ((px - c.x) ** 2 + (pz - c.z) ** 2 > 1e-4) {
        let diff = dyaw - c.yaw; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        c.yaw += diff * Math.min(1, dt * 8);
      }
      c.x = px; c.z = pz;
      const y = LAND_Y;
      c.body.setNextKinematicTranslation({ x: px, y, z: pz });
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.yaw);
      c.body.setNextKinematicRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
      c.root.position.set(px, y, pz);
      c.root.quaternion.copy(q);
      for (let i = 0; i < 4; i++) {
        const w = c.wheels[i];
        if (w) (w.children[0] as THREE.Object3D).rotation.x += (c.speed / c.spec.wheelRadius) * dt;
      }
    }
    // luces de los semáforos cercanos
    let k = 0;
    for (const s of this.signalViz) {
      const near = (s.x - fx) ** 2 + (s.z - fz) ** 2 < 450 * 450;
      const st = near ? this.lightState(s.node, s.dirX, s.dirZ) : 'x';
      const set = (on: boolean, r: number, g: number, b: number) => {
        const f = on ? 1 : 0.06;
        this.bulbColors[k * 3] = r * f * (on ? 4 : 1); this.bulbColors[k * 3 + 1] = g * f * (on ? 4 : 1); this.bulbColors[k * 3 + 2] = b * f * (on ? 4 : 1);
        k++;
      };
      set(st === 'r', 1, 0.08, 0.05); set(st === 'a', 1, 0.55, 0.05); set(st === 'g', 0.1, 1, 0.35);
    }
    this.bulbs.instanceColor!.needsUpdate = true;
  }
}
