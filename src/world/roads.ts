// Calles de un chunk: calzadas, calles peatonales, bordillos, marcas viales, pasos de cebra y áreas.
import * as THREE from 'three';
import { AreaKind, CHUNK_SIZE, DM, LAND_Y, RoadKind, type ChunkData } from './constants';

export type SurfaceKey = 'asphalt' | 'cobble' | 'slab' | 'concrete' | 'cycle' | 'path' | 'curb' | 'kerbslope' | 'marking' | 'grass' | 'water' | 'pitch' | 'parking' | 'pier';

class GeoBuilder {
  p: number[] = []; n: number[] = []; uv: number[] = []; i: number[] = [];
  constructor(private ox: number, private oz: number, private uvScale: number) {}
  vert(x: number, y: number, z: number, nx = 0, ny = 1, nz = 0) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz);
    this.uv.push((x + this.ox) / this.uvScale, (z + this.oz) / this.uvScale);
    return this.p.length / 3 - 1;
  }
  quad(a: number, b: number, c: number, d: number) { this.i.push(a, b, c, a, c, d); }
  build(): THREE.BufferGeometry | null {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}

type P = [number, number];

/** Desplaza una polilínea lateralmente (izquierda positiva) con uniones en inglete limitadas. */
function offsetLine(pts: P[], off: number): P[] {
  const out: P[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[Math.min(pts.length - 1, i + 1)];
    let d1x = b[0] - a[0], d1z = b[1] - a[1], d2x = c[0] - b[0], d2z = c[1] - b[1];
    const l1 = Math.hypot(d1x, d1z) || 1, l2 = Math.hypot(d2x, d2z) || 1;
    d1x /= l1; d1z /= l1; d2x /= l2; d2z /= l2;
    if (i === 0) { d1x = d2x; d1z = d2z; }
    if (i === pts.length - 1) { d2x = d1x; d2z = d1z; }
    let nx = -(d1z + d2z), nz = d1x + d2x;
    const nl = Math.hypot(nx, nz) || 1;
    nx /= nl; nz /= nl;
    // factor de inglete
    const dot = nx * -d1z + nz * d1x;
    const k = Math.min(1 / Math.max(dot, 0.35), 2.5);
    out.push([b[0] + nx * off * k, b[1] + nz * off * k]);
  }
  return out;
}

function ribbon(gb: GeoBuilder, pts: P[], left: number, right: number, y: number) {
  const L = offsetLine(pts, left), R = offsetLine(pts, right);
  let prev: [number, number] | null = null;
  for (let i = 0; i < pts.length; i++) {
    const a = gb.vert(L[i][0], y, L[i][1]), b = gb.vert(R[i][0], y, R[i][1]);
    if (prev) gb.quad(prev[0], a, b, prev[1]);
    prev = [a, b];
  }
}

/** Trocea una polilínea en tramos de longitud máxima `step`. */
function densify(pts: P[], step: number): P[] {
  const out: P[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

/** Tramos de la polilínea que quedan fuera de los cruces. */
function outsideCrossings(pts: P[], crossings: [number, number, number][], extra: number): P[][] {
  const d = densify(pts, 1.5);
  const runs: P[][] = [];
  let cur: P[] = [];
  for (const p of d) {
    let inside = false;
    for (const [x, z, r] of crossings) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < (r + extra) ** 2) { inside = true; break; }
    if (inside) { if (cur.length > 1) runs.push(cur); cur = []; } else cur.push(p);
  }
  if (cur.length > 1) runs.push(cur);
  return runs;
}

function dashes(gb: GeoBuilder, pts: P[], off: number, width: number, dash: number, gap: number, y: number) {
  const line = offsetLine(pts, off);
  let acc = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    if (len < 1e-3) continue;
    const ux = dx / len, uz = dz / len, nx = -uz * width / 2, nz = ux * width / 2;
    let t = 0;
    while (t < len) {
      const period = dash + gap;
      const ph = (acc + t) % period;
      if (gap === 0 || ph < dash) {
        const segEnd = gap === 0 ? len : Math.min(len, t + (dash - ph));
        const s0 = [a[0] + ux * t, a[1] + uz * t], s1 = [a[0] + ux * segEnd, a[1] + uz * segEnd];
        const v0 = gb.vert(s0[0] + nx, y, s0[1] + nz), v1 = gb.vert(s0[0] - nx, y, s0[1] - nz);
        const v2 = gb.vert(s1[0] - nx, y, s1[1] - nz), v3 = gb.vert(s1[0] + nx, y, s1[1] + nz);
        gb.quad(v0, v1, v2, v3);
        t = segEnd + 1e-4;
      } else t += period - ph;
    }
    acc += len;
  }
}

export function buildRoads(c: ChunkData): Map<SurfaceKey, THREE.BufferGeometry> {
  const ox = c.cx * CHUNK_SIZE, oz = c.cz * CHUNK_SIZE;
  const builders = new Map<SurfaceKey, GeoBuilder>();
  const gb = (k: SurfaceKey, scale = 4) => { let b = builders.get(k); if (!b) builders.set(k, (b = new GeoBuilder(ox, oz, scale))); return b; };
  const crossings: [number, number, number][] = [];
  for (let i = 0; i < c.x.length; i += 3) crossings.push([c.x[i] / DM, c.x[i + 1] / DM, c.x[i + 2] / DM]);
  const dec = (arr: number[]): P[] => { const o: P[] = []; for (let i = 0; i < arr.length; i += 2) o.push([arr[i] / DM, arr[i + 1] / DM]); return o; };

  // áreas primero (debajo de las calles)
  for (const a of c.a) {
    const key: SurfaceKey | null = a.k === AreaKind.Grass ? 'grass' : a.k === AreaKind.Plaza ? 'slab' : a.k === AreaKind.Water ? 'water'
      : a.k === AreaKind.Parking || a.k === AreaKind.Asphalt ? 'asphalt' : a.k === AreaKind.Pitch ? 'pitch' : a.k === AreaKind.Pier ? 'pier' : null;
    if (!key) continue;
    const y = LAND_Y + (key === 'grass' ? 0.018 : key === 'water' ? 0.01 : key === 'asphalt' ? 0.028 : 0.014);
    const rings = a.r.map(dec);
    const contour = rings[0].map(([x, z]) => new THREE.Vector2(x, z));
    const holes = rings.slice(1).map((r) => r.map(([x, z]) => new THREE.Vector2(x, z)));
    let tris: number[][];
    try { tris = THREE.ShapeUtils.triangulateShape(contour, holes); } catch { continue; }
    const all = [...contour, ...holes.flat()];
    const b = gb(key, key === 'grass' ? 3 : 4);
    const base = b.p.length / 3;
    for (const v of all) b.vert(v.x, y, v.y);
    for (const t of tris) {
      const [A, B, C] = t.map((k) => all[k]);
      const cross = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
      if (cross < 0) b.i.push(base + t[0], base + t[1], base + t[2]); else b.i.push(base + t[0], base + t[2], base + t[1]);
    }
  }

  for (const r of c.r) {
    if (r.b === -1) continue; // túneles: más adelante
    const pts = dec(r.p);
    if (pts.length < 2) continue;
    const w = r.w / DM, hw = w / 2;
    const k = r.k;
    if (k <= RoadKind.Service) {
      const y = LAND_Y + 0.03;
      ribbon(gb('asphalt', 6), pts, hw, -hw, y);
      // bordillo + rampa de acera, fuera de los cruces
      if (k !== RoadKind.Service) {
        for (const run of outsideCrossings(pts, crossings, 0.5)) {
          for (const side of [1, -1]) {
            const e0 = offsetLine(run, side * hw), e1 = offsetLine(run, side * (hw + 0.22)), e2 = offsetLine(run, side * (hw + 1.1));
            const cb = gb('curb', 2), ks = gb('kerbslope', 0.8);
            let prev: number[] | null = null, prevS: number[] | null = null;
            for (let i = 0; i < run.length; i++) {
              // cara vertical + canto del bordillo
              const a0 = cb.vert(e0[i][0], y, e0[i][1]), a1 = cb.vert(e0[i][0], LAND_Y + 0.15, e0[i][1]), a2 = cb.vert(e1[i][0], LAND_Y + 0.15, e1[i][1]);
              const s0 = ks.vert(e1[i][0], LAND_Y + 0.15, e1[i][1]), s1 = ks.vert(e2[i][0], LAND_Y + 0.006, e2[i][1]);
              if (prev && prevS) {
                if (side > 0) { cb.quad(prev[0], a0, a1, prev[1]); cb.quad(prev[1], a1, a2, prev[2]); ks.quad(prevS[0], s0, s1, prevS[1]); }
                else { cb.quad(prev[0], prev[1], a1, a0); cb.quad(prev[1], prev[2], a2, a1); ks.quad(prevS[0], prevS[1], s1, s0); }
              }
              prev = [a0, a1, a2]; prevS = [s0, s1];
            }
          }
        }
        // marcas viales
        const mk = gb('marking', 4);
        const ym = LAND_Y + 0.045;
        for (const run of outsideCrossings(pts, crossings, 1.5)) {
          const lanes = Math.max(1, r.ln);
          if (!r.o && lanes >= 2) {
            if (k <= RoadKind.Primary) { dashes(mk, run, 0.12, 0.12, 1, 0, ym); dashes(mk, run, -0.12, 0.12, 1, 0, ym); }
            else dashes(mk, run, 0, 0.12, 3, 4, ym);
            const per = Math.floor(lanes / 2);
            for (let l = 1; l < per; l++) { const off = (hw / per) * l; dashes(mk, run, off, 0.12, 3, 5, ym); dashes(mk, run, -off, 0.12, 3, 5, ym); }
          } else if (r.o && lanes >= 2) {
            for (let l = 1; l < lanes; l++) dashes(mk, run, -hw + (w / lanes) * l, 0.12, 3, 5, ym);
          }
          if (k <= RoadKind.Secondary && w > 6) { dashes(mk, run, hw - 0.35, 0.15, 1, 0, ym); dashes(mk, run, -hw + 0.35, 0.15, 1, 0, ym); }
        }
      }
    } else if (k === RoadKind.Living) ribbon(gb('slab', 3), pts, hw, -hw, LAND_Y + 0.026);
    else if (k === RoadKind.Pedestrian) ribbon(gb('cobble', 2.5), pts, hw, -hw, LAND_Y + 0.024);
    else if (k === RoadKind.Footway || k === RoadKind.Steps) ribbon(gb('concrete', 3), pts, hw, -hw, LAND_Y + 0.036);
    else if (k === RoadKind.Cycleway) ribbon(gb('cycle', 6), pts, hw, -hw, LAND_Y + 0.037);
    else if (k === RoadKind.Path) ribbon(gb('path', 3), pts, hw, -hw, LAND_Y + 0.033);
  }

  // pasos de cebra
  const z = c.pt.zebra ?? [];
  const mk = gb('marking', 4);
  for (let i = 0; i < z.length; i += 4) {
    const a: P = [z[i] / DM, z[i + 1] / DM], b: P = [z[i + 2] / DM, z[i + 3] / DM];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    if (len < 2 || len > 40) continue;
    const ux = dx / len, uz = dz / len, px = -uz * 1.6, pz = ux * 1.6;
    for (let t = 0.6; t < len - 0.4; t += 1.0) {
      const c0: P = [a[0] + ux * t, a[1] + uz * t], c1: P = [a[0] + ux * (t + 0.5), a[1] + uz * (t + 0.5)];
      const y = LAND_Y + 0.047;
      const v0 = mk.vert(c0[0] + px, y, c0[1] + pz), v1 = mk.vert(c0[0] - px, y, c0[1] - pz), v2 = mk.vert(c1[0] - px, y, c1[1] - pz), v3 = mk.vert(c1[0] + px, y, c1[1] + pz);
      mk.quad(v0, v3, v2, v1);
    }
  }

  const out = new Map<SurfaceKey, THREE.BufferGeometry>();
  for (const [key, b] of builders) {
    // asegurar caras hacia arriba en superficies planas (el orden depende de la dirección de la vía)
    if (key !== 'curb') fixUpward(b);
    const g = b.build();
    if (g && key === 'curb') g.computeVertexNormals();
    if (g) out.set(key, g);
  }
  return out;
}

function fixUpward(b: GeoBuilder) {
  const p = b.p, i = b.i;
  for (let t = 0; t < i.length; t += 3) {
    const a = i[t] * 3, bb = i[t + 1] * 3, c = i[t + 2] * 3;
    const crossY = (p[bb + 2] - p[a + 2]) * (p[c] - p[a]) - (p[bb] - p[a]) * (p[c + 2] - p[a + 2]);
    if (crossY < 0) { const tmp = i[t + 1]; i[t + 1] = i[t + 2]; i[t + 2] = tmp; }
  }
}
