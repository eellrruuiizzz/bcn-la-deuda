// Geometría de los edificios de un chunk: paredes (con atributos para el shader de fachada),
// azoteas, balcones (instancias) y la malla de colisión.
import * as THREE from 'three';
import { DM, LAND_Y, Style, type ChunkBuilding } from './constants';
import { STYLES } from './facade';

export interface BuildingMeshes {
  walls: THREE.BufferGeometry;
  roofs: THREE.BufferGeometry;
  balconies: Float32Array; // matrices 4x4
  balconyWidths: Float32Array;
  colliderVerts: Float32Array;
  colliderIdx: Uint32Array;
}

const hash = (n: number) => {
  let x = (n ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

const tmpColor = new THREE.Color();
const ROOF_COLORS = [0x9a6a52, 0x8f8a82, 0xa47a5e, 0x7d7b77, 0xb08868, 0x6f6c68];

export function buildBuildings(list: ChunkBuilding[]): BuildingMeshes {
  const wp: number[] = [], wn: number[] = [], wc: number[] = [], wWall: number[] = [], wInfo: number[] = [], wStyle: number[] = [];
  const wi: number[] = [];
  const rp: number[] = [], rn: number[] = [], rc: number[] = [], ruv: number[] = [];
  const ri: number[] = [];
  const balc: number[] = [], balcW: number[] = [];
  const cv: number[] = [], ci: number[] = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);

  for (const b of list) {
    const st = STYLES[b.s] ?? STYLES[Style.Raval];
    const seed = hash(b.id);
    const h = b.h / DM, mBase = b.m / DM;
    const y0 = LAND_Y + mBase, y1 = LAND_Y + h;
    if (b.c) tmpColor.setHex(b.c); else tmpColor.setHex(st.palette[Math.floor(seed * st.palette.length) % st.palette.length]);
    tmpColor.convertSRGBToLinear();
    const cr = tmpColor.r, cg = tmpColor.g, cb = tmpColor.b;
    const rings = b.r.map((r) => { const pts: [number, number][] = []; for (let i = 0; i < r.length; i += 2) pts.push([r[i] / DM, r[i + 1] / DM]); return pts; });

    rings.forEach((ring, ringIdx) => {
      const n = ring.length;
      for (let i = 0; i < n; i++) {
        const a = ring[i], c = ring[(i + 1) % n];
        const dx = c[0] - a[0], dz = c[1] - a[1];
        const len = Math.hypot(dx, dz);
        if (len < 0.05) continue;
        const nx = -dz / len, nz = dx / len;
        const party = ringIdx === 0 && b.p[i] === '1' ? 1 : 0;
        const base = wp.length / 3;
        // a abajo, c abajo, c arriba, a arriba
        wp.push(a[0], y0, a[1], c[0], y0, c[1], c[0], y1, c[1], a[0], y1, a[1]);
        for (let k = 0; k < 4; k++) { wn.push(nx, 0, nz); wc.push(cr, cg, cb); wInfo.push(len, h, b.f, seed); wStyle.push(b.s, party); }
        wWall.push(0, mBase, len, mBase, len, h, 0, h);
        wi.push(base, base + 1, base + 2, base, base + 2, base + 3);
        // colisión (solo lo que toca el suelo)
        if (mBase < 2.5) {
          const cb0 = cv.length / 3;
          cv.push(a[0], y0, a[1], c[0], y0, c[1], c[0], y1, c[1], a[0], y1, a[1]);
          ci.push(cb0, cb0 + 1, cb0 + 2, cb0, cb0 + 2, cb0 + 3);
        }
        // balcones
        if (ringIdx === 0 && !party && st.balcony && len > 2.4) {
          const nCols = Math.max(1, Math.floor(len / st.colW));
          const cw = len / nCols;
          for (let f = 0; ; f++) {
            const fy = st.groundH + f * st.floorH; // altura del suelo de la planta
            if (fy + st.winH > h - 0.9) break;
            if (fy < mBase + 0.1) continue;
            for (let col = 0; col < nCols; col++) {
              // como en la realidad, no todas las ventanas tienen balcón
              const r = hash(b.id * 31 + f * 7 + col);
              if (b.s === Style.Modern || r < (b.s === Style.Eixample ? 0.08 : 0.22)) continue;
              const t = (col + 0.5) * cw;
              pos.set(a[0] + dx / len * t, LAND_Y + fy, a[1] + dz / len * t);
              q.setFromAxisAngle(up, Math.atan2(nx, nz));
              // Eixample: planta principal con balcón corrido
              const w = b.s === Style.Eixample && f === 0 ? Math.min(cw * 0.98, st.winW + 1.8) : st.winW + 0.5;
              scl.set(w, 1, 1);
              m4.compose(pos, q, scl);
              balc.push(...m4.elements);
              balcW.push(w);
            }
          }
        }
      }
    });

    // azotea (y bajos de pasos elevados)
    const contour = rings[0].map(([x, z]) => new THREE.Vector2(x, z));
    const holes = rings.slice(1).map((r) => r.map(([x, z]) => new THREE.Vector2(x, z)));
    let tris: number[][];
    try { tris = THREE.ShapeUtils.triangulateShape(contour, holes); } catch { continue; }
    const all = [...contour, ...holes.flat()];
    const roofHex = ROOF_COLORS[Math.floor(hash(b.id + 5) * ROOF_COLORS.length)];
    tmpColor.setHex(roofHex).convertSRGBToLinear();
    const faces: [number, number][] = [[y1, 1]];
    if (mBase > 0.5) faces.push([y0, -1]);
    for (const [y, dir] of faces) {
      const base = rp.length / 3;
      for (const v of all) { rp.push(v.x, y, v.y); rn.push(0, dir, 0); rc.push(tmpColor.r, tmpColor.g, tmpColor.b); ruv.push(v.x / 3, v.y / 3); }
      for (const t of tris) {
        // con normal hacia arriba el orden debe ser antihorario visto desde arriba
        const [A, B, C] = t.map((k) => all[k]);
        const cross = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
        const upward = cross < 0;
        if ((dir > 0) === upward) ri.push(base + t[0], base + t[1], base + t[2]);
        else ri.push(base + t[0], base + t[2], base + t[1]);
      }
    }
  }

  const walls = new THREE.BufferGeometry();
  walls.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
  walls.setAttribute('normal', new THREE.Float32BufferAttribute(wn, 3));
  walls.setAttribute('color', new THREE.Float32BufferAttribute(wc, 3));
  walls.setAttribute('aWall', new THREE.Float32BufferAttribute(wWall, 2));
  walls.setAttribute('uv', new THREE.Float32BufferAttribute(wWall, 2));
  walls.setAttribute('aInfo', new THREE.Float32BufferAttribute(wInfo, 4));
  walls.setAttribute('aStyle', new THREE.Float32BufferAttribute(wStyle, 2));
  walls.setIndex(wp.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(wi, 1) : new THREE.Uint16BufferAttribute(wi, 1));
  walls.computeBoundingSphere();

  const roofs = new THREE.BufferGeometry();
  roofs.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
  roofs.setAttribute('normal', new THREE.Float32BufferAttribute(rn, 3));
  roofs.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
  roofs.setAttribute('uv', new THREE.Float32BufferAttribute(ruv, 2));
  roofs.setIndex(ri);
  roofs.computeBoundingSphere();

  return { walls, roofs, balconies: new Float32Array(balc), balconyWidths: new Float32Array(balcW), colliderVerts: new Float32Array(cv), colliderIdx: new Uint32Array(ci) };
}

/** Modelo de balcón (1 m de ancho, se escala en X): losa, barandilla de forja y ménsulas. */
export function makeBalconyGeometry(): { slab: THREE.BufferGeometry; rail: THREE.BufferGeometry } {
  const depth = 0.55;
  const slab = new THREE.BoxGeometry(1, 0.13, depth);
  slab.translate(0, -0.065, depth / 2);
  // barandilla: frontal + laterales con textura recortada (alphaTest)
  const front = new THREE.PlaneGeometry(1, 1.0);
  front.translate(0, 0.5, depth);
  const left = new THREE.PlaneGeometry(depth, 1.0);
  left.rotateY(Math.PI / 2); left.translate(-0.5, 0.5, depth / 2);
  const right = left.clone(); right.translate(1, 0, 0);
  const rail = mergeSimple([front, left, right]);
  return { slab, rail };
}

function mergeSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const g of geos) {
    const base = p.length / 3;
    p.push(...(g.attributes.position.array as Float32Array));
    n.push(...(g.attributes.normal.array as Float32Array));
    uv.push(...(g.attributes.uv.array as Float32Array));
    for (const i of g.index!.array) idx.push(base + i);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(idx);
  return out;
}

/** Textura de forja: barrotes verticales, pasamanos y una greca. */
export function makeRailingTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 256, 128);
  g.fillStyle = '#1b1b1b';
  g.fillRect(0, 0, 256, 9); // pasamanos
  g.fillRect(0, 118, 256, 10);
  g.fillRect(0, 96, 256, 4);
  for (let x = 4; x < 256; x += 16) g.fillRect(x, 0, 4, 128);
  g.strokeStyle = '#1b1b1b'; g.lineWidth = 3;
  for (let x = 12; x < 256; x += 32) { g.beginPath(); g.arc(x, 108, 7, 0, Math.PI * 2); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
