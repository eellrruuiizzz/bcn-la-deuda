// Mundo: carga la zona (manifest + rejilla), gestiona chunks por cercanía, el origen flotante,
// el terreno y las colisiones estáticas.
import * as THREE from 'three';
import type RAPIER_T from '@dimforge/rapier3d-compat';
import { R } from '../core/physics';
import { CHUNK_SIZE, DM, LAND_Y, chunkKey, type ChunkData, type ZoneManifest } from './constants';
import { buildBuildings, makeBalconyGeometry } from './buildings';
import { buildRoads } from './roads';
import { buildProps, makePropKit, type PropKit } from './props';
import { CityMaterials } from './materials';
import type { Preset } from '../core/settings';

interface LoadedChunk {
  key: string;
  cx: number; cz: number;
  data: ChunkData;
  group: THREE.Group;
  detail: THREE.Group | null;
  collider: RAPIER_T.Collider | null;
  balconies: { mats: Float32Array } | null;
}

export class World {
  readonly root = new THREE.Group(); // todo lo anclado al mundo cuelga de aquí (origen flotante)
  readonly origin = new THREE.Vector2(); // origen de render en coordenadas de mundo
  manifest!: ZoneManifest;
  heights!: Int8Array;
  mask!: Uint8Array;
  readonly mats: CityMaterials;
  private kit: PropKit;
  private balconyGeo = makeBalconyGeometry();
  private chunks = new Map<string, LoadedChunk>();
  private pending = new Set<string>();
  private available = new Set<string>();
  private dataCache = new Map<string, Promise<ChunkData>>();
  private base = `${import.meta.env.BASE_URL}data/zone1/`;
  /** carreteras de toda la zona para el minimapa y la colocación del jugador */
  roadsForMap: { k: number; w: number; o: number; ln: number; n: string; p: number[] }[] = [];
  signals: number[] = [];
  onOriginShift: ((dx: number, dz: number) => void)[] = [];
  depthTexture!: THREE.DataTexture;

  constructor(scene: THREE.Scene, private physics: RAPIER_T.World, private preset: Preset) {
    this.mats = new CityMaterials();
    this.kit = makePropKit(this.mats.bark.map, preset.treeCards);
    scene.add(this.root);
  }

  async load(onProgress: (f: number) => void) {
    this.manifest = await (await fetch(this.base + 'manifest.json')).json();
    for (const k of this.manifest.chunks) this.available.add(k);
    const g = this.manifest.grid;
    const buf = new Uint8Array(await (await fetch(this.base + g.file)).arrayBuffer());
    this.heights = new Int8Array(buf.buffer, 0, g.nx * g.nz);
    this.mask = buf.subarray(g.nx * g.nz);
    const mini = await (await fetch(this.base + this.manifest.minimap)).json();
    this.roadsForMap = mini.roads;
    this.signals = mini.signals ?? [];
    // textura de profundidad para el agua
    const tex = new Uint8Array(g.nx * g.nz * 4);
    for (let i = 0; i < g.nx * g.nz; i++) { tex[i * 4] = this.heights[i] + 128; tex[i * 4 + 1] = this.mask[i] * 80; tex[i * 4 + 3] = 255; }
    this.depthTexture = new THREE.DataTexture(tex, g.nx, g.nz, THREE.RGBAFormat);
    this.depthTexture.magFilter = this.depthTexture.minFilter = THREE.LinearFilter;
    this.depthTexture.needsUpdate = true;
    this.buildGroundCollider();
    onProgress(0.2);
  }

  /** Altura del suelo (terreno) en un punto del mundo. */
  groundHeight(x: number, z: number): number {
    const g = this.manifest.grid;
    const fx = (x - g.x0) / g.res, fz = (z - g.z0) / g.res;
    const i = Math.max(0, Math.min(g.nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(g.nz - 2, Math.floor(fz)));
    const tx = THREE.MathUtils.clamp(fx - i, 0, 1), tz = THREE.MathUtils.clamp(fz - j, 0, 1);
    const h = (a: number, b: number) => this.heights[b * g.nx + a] / 10;
    return (h(i, j) * (1 - tx) + h(i + 1, j) * tx) * (1 - tz) + (h(i, j + 1) * (1 - tx) + h(i + 1, j + 1) * tx) * tz;
  }

  /** Distancia aproximada al mar (m), muestreando la rejilla en anillos. */
  seaDistance(x: number, z: number): number {
    const g = this.manifest.grid;
    for (let r = 0; r <= 200; r += 20) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const i = Math.round((x + Math.cos(a) * r - g.x0) / g.res), j = Math.round((z + Math.sin(a) * r - g.z0) / g.res);
        if (i < 0 || j < 0 || i >= g.nx || j >= g.nz) continue;
        if (this.mask[j * g.nx + i] === 0) return r;
      }
    }
    return 999;
  }

  surfaceAt(x: number, z: number): number {
    const g = this.manifest.grid;
    const i = Math.round((x - g.x0) / g.res), j = Math.round((z - g.z0) / g.res);
    if (i < 0 || j < 0 || i >= g.nx || j >= g.nz) return 1;
    return this.mask[j * g.nx + i];
  }

  private buildGroundCollider() {
    const g = this.manifest.grid;
    const nrows = g.nz - 1, ncols = g.nx - 1;
    // Rapier: matriz (nrows+1)x(ncols+1) en orden por columnas; filas a lo largo de Z, columnas a lo largo de X
    const hts = new Float32Array((nrows + 1) * (ncols + 1));
    for (let j = 0; j <= ncols; j++) for (let i = 0; i <= nrows; i++) hts[i + j * (nrows + 1)] = this.heights[i * g.nx + j] / 10;
    const sx = ncols * g.res, sz = nrows * g.res;
    const body = this.physics.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(g.x0 + sx / 2, 0, g.z0 + sz / 2));
    this.physics.createCollider(R.ColliderDesc.heightfield(nrows, ncols, hts, { x: sx, y: 1, z: sz }).setFriction(1), body);
  }

  toRender(x: number, z: number, out = new THREE.Vector3(), y = 0) { return out.set(x - this.origin.x, y, z - this.origin.y); }

  /** Recentrar el origen de render si el foco se aleja (evita temblores lejos del centro). */
  updateOrigin(fx: number, fz: number) {
    if (Math.abs(fx - this.origin.x) < 1000 && Math.abs(fz - this.origin.y) < 1000) return false;
    const nx = Math.round(fx / CHUNK_SIZE) * CHUNK_SIZE, nz = Math.round(fz / CHUNK_SIZE) * CHUNK_SIZE;
    const dx = nx - this.origin.x, dz = nz - this.origin.y;
    this.origin.set(nx, nz);
    this.root.position.set(-nx, 0, -nz);
    for (const f of this.onOriginShift) f(dx, dz);
    return true;
  }

  setOrigin(x: number, z: number) {
    this.origin.set(Math.round(x / CHUNK_SIZE) * CHUNK_SIZE, Math.round(z / CHUNK_SIZE) * CHUNK_SIZE);
    this.root.position.set(-this.origin.x, 0, -this.origin.y);
  }

  private fetchChunk(key: string): Promise<ChunkData> {
    let p = this.dataCache.get(key);
    if (!p) {
      const [cx, cz] = key.split(',');
      p = fetch(`${this.base}chunk_${cx}_${cz}.json`).then((r) => r.json());
      this.dataCache.set(key, p);
    }
    return p;
  }

  /** Carga/descarga chunks alrededor de un punto. `budget` = chunks a construir este frame. */
  update(fx: number, fz: number, budget = 2) {
    const R2 = this.preset.chunkRadius;
    const want: { key: string; d: number; cx: number; cz: number }[] = [];
    const c0x = Math.floor((fx - R2) / CHUNK_SIZE), c1x = Math.floor((fx + R2) / CHUNK_SIZE);
    const c0z = Math.floor((fz - R2) / CHUNK_SIZE), c1z = Math.floor((fz + R2) / CHUNK_SIZE);
    for (let cx = c0x; cx <= c1x; cx++) for (let cz = c0z; cz <= c1z; cz++) {
      const key = chunkKey(cx, cz);
      if (!this.available.has(key)) continue;
      const d = Math.hypot((cx + 0.5) * CHUNK_SIZE - fx, (cz + 0.5) * CHUNK_SIZE - fz);
      if (d < R2) want.push({ key, d, cx, cz });
    }
    want.sort((a, b) => a.d - b.d);
    let built = 0;
    for (const w of want) {
      if (this.chunks.has(w.key) || this.pending.has(w.key)) continue;
      if (built >= budget) break;
      built++;
      this.pending.add(w.key);
      this.fetchChunk(w.key).then((data) => {
        this.pending.delete(w.key);
        if (!this.chunks.has(w.key)) this.buildChunk(data);
      });
    }
    // descargar lejanos y gestionar el detalle cercano
    for (const ch of this.chunks.values()) {
      const d = Math.hypot((ch.cx + 0.5) * CHUNK_SIZE - fx, (ch.cz + 0.5) * CHUNK_SIZE - fz);
      if (d > R2 + 250) { this.unload(ch); continue; }
      const det = this.preset.detailRadius + 100;
      if (d < det && !ch.detail) this.buildDetail(ch);
      else if (d > det + 120 && ch.detail) { this.disposeGroup(ch.detail); ch.group.remove(ch.detail); ch.detail = null; }
      // colisiones solo cerca (barato y suficiente)
      if (d < 450 && !ch.collider) this.buildCollider(ch);
      else if (d > 600 && ch.collider) { this.physics.removeCollider(ch.collider, false); ch.collider = null; }
    }
  }

  get loadedCount() { return this.chunks.size; }
  get pendingCount() { return this.pending.size; }

  private buildChunk(data: ChunkData) {
    const key = chunkKey(data.cx, data.cz);
    const group = new THREE.Group();
    group.position.set(data.cx * CHUNK_SIZE, 0, data.cz * CHUNK_SIZE);
    group.add(this.buildTerrain(data.cx, data.cz));
    if (data.b.length) {
      const bm = buildBuildings(data.b);
      const walls = new THREE.Mesh(bm.walls, this.mats.facade);
      walls.castShadow = walls.receiveShadow = true;
      const roofs = new THREE.Mesh(bm.roofs, this.mats.roof);
      roofs.castShadow = roofs.receiveShadow = true;
      group.add(walls, roofs);
      (group.userData as { bm?: unknown }).bm = { cv: bm.colliderVerts, ci: bm.colliderIdx, balc: bm.balconies };
    }
    for (const [k, geo] of buildRoads(data)) {
      const m = new THREE.Mesh(geo, this.mats.surfaces.get(k)!);
      m.receiveShadow = true;
      m.renderOrder = k === 'marking' ? 1 : 0;
      group.add(m);
    }
    if (data.q.length) group.add(this.buildQuays(data));
    this.root.add(group);
    this.chunks.set(key, { key, cx: data.cx, cz: data.cz, data, group, detail: null, collider: null, balconies: null });
  }

  private buildTerrain(cx: number, cz: number): THREE.Mesh {
    const g = this.manifest.grid;
    const n = CHUNK_SIZE / g.res;
    const pos = new Float32Array((n + 1) * (n + 1) * 3), uv = new Float32Array((n + 1) * (n + 1) * 2), sand = new Float32Array((n + 1) * (n + 1));
    const idx: number[] = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const wx = cx * CHUNK_SIZE + i * g.res, wz = cz * CHUNK_SIZE + j * g.res;
      const gi = Math.round((wx - g.x0) / g.res), gj = Math.round((wz - g.z0) / g.res);
      const inside = gi >= 0 && gj >= 0 && gi < g.nx && gj < g.nz;
      const k = j * (n + 1) + i;
      const h = inside ? this.heights[gj * g.nx + gi] / 10 : LAND_Y;
      const m = inside ? this.mask[gj * g.nx + gi] : 1;
      pos[k * 3] = i * g.res; pos[k * 3 + 1] = h; pos[k * 3 + 2] = j * g.res;
      uv[k * 2] = wx / this.mats.panot.size; uv[k * 2 + 1] = wz / this.mats.panot.size;
      sand[k] = m === 0 || m === 2 ? 1 : 0;
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('aSand', new THREE.BufferAttribute(sand, 1));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, this.mats.terrain);
    mesh.receiveShadow = true;
    return mesh;
  }

  private buildQuays(data: ChunkData): THREE.Mesh {
    const p: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = [];
    let u = 0;
    for (const s of data.q) {
      const a = [s[0] / DM, s[1] / DM], b = [s[2] / DM, s[3] / DM];
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      // la costa deja la tierra a la izquierda del sentido de avance: el mar queda a la derecha
      const nx = -dz / len, nz = dx / len; // en coords x,z (z = -norte) esto apunta al mar
      const base = p.length / 3;
      p.push(a[0], LAND_Y + 0.05, a[1], b[0], LAND_Y + 0.05, b[1], b[0], -4, b[1], a[0], -4, a[1]);
      for (let k = 0; k < 4; k++) nrm.push(nx, 0, nz);
      uv.push(u / 2, LAND_Y / 2, (u + len) / 2, LAND_Y / 2, (u + len) / 2, -2, u / 2, -2);
      u += len;
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, this.mats.quay);
    (m.material as THREE.Material).side = THREE.DoubleSide;
    m.receiveShadow = true;
    return m;
  }

  private buildDetail(ch: LoadedChunk) {
    const det = new THREE.Group();
    const pts: Record<string, [number, number][]> = {};
    for (const [k, arr] of Object.entries(ch.data.pt)) {
      if (k === 'zebra') continue;
      const list: [number, number][] = [];
      for (let i = 0; i < arr.length; i += 2) list.push([arr[i] / DM, arr[i + 1] / DM]);
      pts[k] = list;
    }
    // orientar el brazo de las farolas hacia la calle más cercana
    const lampDirs = new Map<number, number>();
    (pts.lamp ?? []).forEach(([x, z], i) => {
      let best = Infinity, dir = 0;
      for (const r of ch.data.r) {
        if (r.k > 7) continue;
        for (let k = 0; k + 3 < r.p.length; k += 2) {
          const ax = r.p[k] / DM, az = r.p[k + 1] / DM, bx = r.p[k + 2] / DM, bz = r.p[k + 3] / DM;
          const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
          const t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
          const px = ax + dx * t - x, pz = az + dz * t - z, d = px * px + pz * pz;
          if (d < best) { best = d; dir = Math.atan2(-pz, px); }
        }
      }
      lampDirs.set(i, dir);
    });
    det.add(buildProps(this.kit, pts, LAND_Y, lampDirs));
    const bm = (ch.group.userData as { bm?: { balc: Float32Array } }).bm;
    if (bm && bm.balc.length) {
      const count = bm.balc.length / 16;
      const slab = new THREE.InstancedMesh(this.balconyGeo.slab, this.mats.balconySlab, count);
      const rail = new THREE.InstancedMesh(this.balconyGeo.rail, this.mats.balconyRail, count);
      slab.instanceMatrix.array.set(bm.balc);
      rail.instanceMatrix.array.set(bm.balc);
      slab.castShadow = rail.castShadow = true;
      slab.receiveShadow = true;
      slab.computeBoundingSphere(); rail.computeBoundingSphere();
      det.add(slab, rail);
    }
    ch.group.add(det);
    ch.detail = det;
  }

  private buildCollider(ch: LoadedChunk) {
    const bm = (ch.group.userData as { bm?: { cv: Float32Array; ci: Uint32Array } }).bm;
    if (!bm || !bm.ci.length) return;
    const verts = new Float32Array(bm.cv.length);
    for (let i = 0; i < bm.cv.length; i += 3) { verts[i] = bm.cv[i] + ch.cx * CHUNK_SIZE; verts[i + 1] = bm.cv[i + 1]; verts[i + 2] = bm.cv[i + 2] + ch.cz * CHUNK_SIZE; }
    ch.collider = this.physics.createCollider(R.ColliderDesc.trimesh(verts, bm.ci).setFriction(0.3));
  }

  private unload(ch: LoadedChunk) {
    if (ch.collider) this.physics.removeCollider(ch.collider, false);
    this.disposeGroup(ch.group);
    this.root.remove(ch.group);
    this.chunks.delete(ch.key);
  }

  private disposeGroup(g: THREE.Object3D) {
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry && !(m as THREE.InstancedMesh).isInstancedMesh) m.geometry.dispose();
      if ((m as THREE.InstancedMesh).isInstancedMesh) (m as THREE.InstancedMesh).dispose();
    });
  }

  /** Punto de calle más cercano y su dirección (para colocar coches). */
  nearestRoad(x: number, z: number): { x: number; z: number; heading: number; w: number } | null {
    let best = Infinity, res: { x: number; z: number; heading: number; w: number } | null = null;
    for (const r of this.roadsForMap) {
      if (r.k > 4) continue;
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const ax = r.p[i], az = r.p[i + 1], bx = r.p[i + 2], bz = r.p[i + 3];
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        const t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
        const px = ax + dx * t, pz = az + dz * t, d = (px - x) ** 2 + (pz - z) ** 2;
        if (d < best) { best = d; res = { x: px, z: pz, heading: Math.atan2(dx, dz), w: r.w }; }
      }
    }
    return res;
  }

  setNight(night: number) {
    this.kit.glowMat.opacity = night * 0.55;
    this.kit.lampHeadMat.emissiveIntensity = night * 6;
  }
}
