// Modelo procedural de coche (se sustituirá por GLB realistas): carrocería extruida con perfil
// lateral y biselado, techo, lunas tintadas, faros/pilotos emisivos, retrovisores y ruedas con llanta.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface CarSpec {
  name: string;
  length: number; width: number; height: number;
  wheelbase: number; wheelRadius: number;
  color: number;
  profile: 'hatch' | 'sedan' | 'coupe' | 'suv' | 'taxi';
}

export interface CarVisual {
  root: THREE.Group;
  body: THREE.Group;
  wheels: THREE.Group[]; // FL, FR, RL, RR
  brakeMat: THREE.MeshStandardMaterial;
  headMat: THREE.MeshStandardMaterial;
  paint: THREE.MeshPhysicalMaterial;
}

interface Dims { L: number; H: number; belt: number; nose: number; hoodLen: number; cabRear: number; roofRear: number; roofFront: number; cabFront: number; wb: number; wr: number }
function dims(s: CarSpec): Dims {
  const L = s.length, H = s.height;
  const belt = s.profile === 'suv' ? 1.02 : s.profile === 'coupe' ? 0.78 : 0.86;
  const nose = s.profile === 'suv' ? 0.88 : s.profile === 'coupe' ? 0.6 : 0.7;
  const hoodLen = s.profile === 'hatch' ? 1.0 : s.profile === 'suv' ? 1.2 : 1.3;
  const cabFront = L / 2 - hoodLen;
  const roofFront = cabFront - (s.profile === 'coupe' ? 1.0 : 0.78);
  let cabRear: number, roofRear: number;
  if (s.profile === 'hatch' || s.profile === 'suv') { cabRear = -L / 2 + 0.22; roofRear = -L / 2 + 0.42; }
  else if (s.profile === 'coupe') { cabRear = -L / 2 + 0.55; roofRear = -0.45; }
  else { cabRear = -L / 2 + 0.95; roofRear = cabRear + 0.6; }
  return { L, H, belt, nose, hoodLen, cabRear, roofRear, roofFront, cabFront, wb: s.wheelbase, wr: s.wheelRadius };
}

/** Perfil lateral de la carrocería (z = largo, y = alto) con pasos de rueda, capó y maletero. */
function lowerProfile(d: Dims): THREE.Shape {
  const { L, belt, nose, hoodLen, wb, wr } = d;
  const R = wr + 0.07, y0 = 0.26;
  const sh = new THREE.Shape();
  sh.moveTo(-L / 2, y0 + 0.05);
  sh.lineTo(-wb / 2 - R, y0);
  sh.lineTo(-wb / 2 - R, wr);
  sh.absarc(-wb / 2, wr, R, Math.PI, 0, true);
  sh.lineTo(-wb / 2 + R, y0);
  sh.lineTo(wb / 2 - R, y0);
  sh.lineTo(wb / 2 - R, wr);
  sh.absarc(wb / 2, wr, R, Math.PI, 0, true);
  sh.lineTo(wb / 2 + R, y0);
  sh.lineTo(L / 2 - 0.05, y0 + 0.05);
  sh.quadraticCurveTo(L / 2 + 0.03, y0 + 0.1, L / 2, nose - 0.14);
  sh.quadraticCurveTo(L / 2 - 0.02, nose, L / 2 - 0.25, nose + 0.03);
  sh.quadraticCurveTo(L / 2 - hoodLen * 0.5, belt - 0.02, L / 2 - hoodLen, belt);
  sh.lineTo(-L / 2 + 0.3, belt + 0.02);
  sh.quadraticCurveTo(-L / 2 + 0.02, belt, -L / 2, belt - 0.15);
  sh.lineTo(-L / 2, y0 + 0.05);
  return sh;
}

/** Habitáculo (cristal): base en la cintura, techo y lunas inclinadas. */
function cabinProfile(d: Dims): THREE.Shape {
  const { belt, H, cabRear, roofRear, roofFront, cabFront } = d;
  const sh = new THREE.Shape();
  sh.moveTo(cabRear, belt - 0.02);
  sh.lineTo(cabFront + 0.05, belt - 0.02);
  sh.quadraticCurveTo(roofFront + 0.1, H - 0.08, roofFront - 0.05, H);
  sh.lineTo(roofRear + 0.08, H);
  sh.quadraticCurveTo(roofRear - 0.06, H - 0.03, cabRear, belt + 0.06);
  sh.lineTo(cabRear, belt - 0.02);
  return sh;
}

function extrudeSide(shape: THREE.Shape, width: number, bevel: number): THREE.ExtrudeGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: 3, curveSegments: 14 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2); // largo a lo largo de Z (morro hacia +Z)
  g.computeVertexNormals();
  return g;
}

export function buildCarModel(s: CarSpec): CarVisual {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ color: s.color, metalness: 0.15, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.04 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x06080a, metalness: 0.3, roughness: 0.03, transparent: true, opacity: 0.88 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.55, metalness: 0.2 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xcfd3d6, roughness: 0.15, metalness: 1 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0.4, roughness: 0.1 });
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff1a10, emissiveIntensity: 0.6, roughness: 0.3 });
  const d = dims(s);
  const lower = new THREE.Mesh(extrudeSide(lowerProfile(d), s.width, 0.09), paint);
  const cabW = s.width * 0.86;
  const cabin = new THREE.Mesh(extrudeSide(cabinProfile(d), cabW, 0.06), glass);
  lower.castShadow = cabin.castShadow = true;
  body.add(lower, cabin);
  // techo y pilares en el color de la carrocería
  const roofLen = d.roofFront - d.roofRear - 0.05;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(cabW - 0.04, 0.06, roofLen), paint);
  roof.position.set(0, d.H - 0.005, (d.roofFront + d.roofRear) / 2 - 0.02);
  roof.castShadow = true;
  body.add(roof);
  const pillar = (z0: number, y0: number, z1: number, y1: number, w = 0.09) => {
    const len = Math.hypot(z1 - z0, y1 - y0);
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, len, w), paint);
      p.position.set(sx * (cabW / 2 - 0.0), (y0 + y1) / 2, (z0 + z1) / 2);
      p.rotation.x = Math.atan2(z1 - z0, y1 - y0);
      body.add(p);
    }
  };
  pillar(d.cabFront + 0.02, d.belt, d.roofFront - 0.03, d.H); // A
  pillar(d.cabRear + 0.02, d.belt + 0.04, d.roofRear + 0.06, d.H, 0.16); // C
  pillar((d.roofFront + d.roofRear) / 2 - 0.1, d.belt, (d.roofFront + d.roofRear) / 2 - 0.1, d.H, 0.1); // B
  if (s.profile === 'taxi') {
    // taxi de Barcelona: negro con puertas amarillas
    const yellow = new THREE.MeshPhysicalMaterial({ color: 0xf2b705, roughness: 0.35, clearcoat: 1 });
    for (const sx of [-1, 1]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.02, d.belt - 0.38, d.wb - 0.85), yellow);
      door.position.set(sx * (s.width / 2 + 0.005), (d.belt + 0.36) / 2, 0);
      body.add(door);
    }
  }
  const belt = d.belt;
  // bajos y paragolpes oscuros
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(s.width - 0.1, 0.1, s.length - 0.25), trim);
  skirt.position.y = 0.27;
  body.add(skirt);
  const L = s.length / 2;
  const nose = d.nose;
  // faros y pilotos
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.1), headMat);
    hl.position.set(sx * (s.width / 2 - 0.32), nose - 0.1, L - 0.04);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.08), brakeMat);
    tl.position.set(sx * (s.width / 2 - 0.3), belt - 0.12, -L + 0.0);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.12), paint);
    mirror.position.set(sx * (s.width / 2 + 0.06), belt + 0.1, d.cabFront - 0.1);
    body.add(hl, tl, mirror);
  }
  const grille = new THREE.Mesh(new THREE.BoxGeometry(s.width * 0.45, 0.14, 0.06), trim);
  grille.position.set(0, nose - 0.3, L + 0.0);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.11, 0.02), new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.4 }));
  plate.position.set(0, 0.55, -L - 0.01);
  body.add(grille, plate);
  if (s.profile === 'taxi') {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.22), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x22ff44, emissiveIntensity: 1 }));
    sign.position.set(0, s.height + 0.08, (d.roofFront + d.roofRear) / 2);
    body.add(sign);
  }

  // ruedas
  const tire = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 });
  const tireGeo = new THREE.CylinderGeometry(s.wheelRadius, s.wheelRadius, 0.24, 24, 1);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(s.wheelRadius * 0.64, s.wheelRadius * 0.64, 0.26, 10, 1);
  rimGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.03, s.wheelRadius * 1.1, 0.06);
  const wheels: THREE.Group[] = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const w = new THREE.Group();
    const spin = new THREE.Group();
    const t = new THREE.Mesh(tireGeo, tire); t.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, chrome);
    spin.add(t, rim);
    for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(spokeGeo, trim); sp.rotation.x = (k / 5) * Math.PI * 2; sp.position.x = sx * 0.12; spin.add(sp); }
    w.add(spin);
    w.position.set(sx * (s.width / 2 - 0.12), s.wheelRadius, sz * s.wheelbase / 2);
    root.add(w);
    wheels.push(w);
  }
  return { root, body, wheels, brakeMat, headMat, paint };
}

export const CAR_SPECS: CarSpec[] = [
  { name: 'Sierra Ibiz', length: 4.1, width: 1.78, height: 1.44, wheelbase: 2.56, wheelRadius: 0.32, color: 0x9c1a1c, profile: 'hatch' },
  { name: 'Bavaria S3', length: 4.6, width: 1.84, height: 1.42, wheelbase: 2.82, wheelRadius: 0.34, color: 0x1d2a3a, profile: 'sedan' },
  { name: 'Stallione GT', length: 4.4, width: 1.9, height: 1.28, wheelbase: 2.6, wheelRadius: 0.35, color: 0xb0121a, profile: 'coupe' },
  { name: 'Montaña X5', length: 4.8, width: 1.95, height: 1.72, wheelbase: 2.9, wheelRadius: 0.38, color: 0x2a2d2e, profile: 'suv' },
  { name: 'Taxi BCN', length: 4.5, width: 1.8, height: 1.48, wheelbase: 2.7, wheelRadius: 0.33, color: 0x121212, profile: 'taxi' },
];


/**
 * Versión fusionada de un coche para el tráfico (pocas llamadas de dibujo): carrocería pintada, cristales,
 * resto de piezas con colores por vértice, faros, pilotos y 4 ruedas de una malla cada una.
 * Hijos de root: [carrocería, ruedaFL, ruedaFR, ruedaRL, ruedaRR]; cada rueda tiene un hijo que gira.
 */
export function buildMergedCar(s: CarSpec): { root: THREE.Group; paint: THREE.MeshPhysicalMaterial; head: THREE.MeshStandardMaterial; brake: THREE.MeshStandardMaterial } {
  const v = buildCarModel(s);
  v.root.updateMatrixWorld(true);
  const groups = new Map<string, THREE.BufferGeometry[]>();
  const add = (k: string, g: THREE.BufferGeometry) => { let l = groups.get(k); if (!l) groups.set(k, (l = [])); l.push(g); };
  const prep = (m: THREE.Mesh, rel: THREE.Matrix4, color?: THREE.Color) => {
    let g = m.geometry.clone();
    g = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(rel);
    if (color) {
      const c = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < c.length; i += 3) { c[i] = color.r; c[i + 1] = color.g; c[i + 2] = color.b; }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    return g;
  };
  const inv = new THREE.Matrix4().copy(v.root.matrixWorld).invert();
  v.body.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const rel = inv.clone().multiply(m.matrixWorld);
    const mat = m.material as THREE.MeshStandardMaterial;
    if (mat === v.paint) add('paint', prep(m, rel));
    else if (mat === v.headMat) add('head', prep(m, rel));
    else if (mat === v.brakeMat) add('brake', prep(m, rel));
    else if ((mat as THREE.MeshPhysicalMaterial).transparent) add('glass', prep(m, rel));
    else add('misc', prep(m, rel, mat.color));
  });
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const paint = v.paint;
  const head = v.headMat, brake = v.brakeMat;
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x06080a, metalness: 0.3, roughness: 0.03, transparent: true, opacity: 0.88 });
  const miscMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.4 });
  const mats: Record<string, THREE.Material> = { paint, head, brake, glass: glassMat, misc: miscMat };
  for (const [k, list] of groups) {
    const g = mergeGeometries(list);
    if (!g) continue;
    const mesh = new THREE.Mesh(g, mats[k]);
    mesh.castShadow = k === 'paint';
    body.add(mesh);
  }
  // ruedas: neumático + llanta + radios en una sola malla con colores por vértice
  const wheelMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 });
  for (const w of v.wheels) {
    const spin = w.children[0];
    const list: THREE.BufferGeometry[] = [];
    const winv = new THREE.Matrix4().copy(spin.matrixWorld).invert();
    spin.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      list.push(prep(m, winv.clone().multiply(m.matrixWorld), (m.material as THREE.MeshStandardMaterial).color));
    });
    const g = mergeGeometries(list);
    const wg = new THREE.Group();
    wg.position.copy(w.position);
    const sp = new THREE.Group();
    if (g) sp.add(new THREE.Mesh(g, wheelMat));
    wg.add(sp);
    root.add(wg);
  }
  return { root, paint, head, brake };
}
