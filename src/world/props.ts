// Mobiliario y vegetación instanciados: plátanos, palmeras, farolas, semáforos, bancos, papeleras,
// estaciones de bicis, bocas de metro y charcos de luz de las farolas por la noche.
import * as THREE from 'three';
import { atmo, patchShader } from '../render/atmosphere';

const rand = (s: number) => { const x = Math.sin(s * 12.9898) * 43758.5453; return x - Math.floor(x); };

// ------------------------------------------------------------------ texturas procedurales
function leafTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 256, 256);
  let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 520; i++) {
    const x = 20 + r() * 216, y = 20 + r() * 216, rad = 7 + r() * 9, a = r() * 6.28;
    const dist = Math.hypot(x - 128, y - 128);
    if (dist > 118 * (0.75 + r() * 0.3)) continue;
    const v = 0.65 + r() * 0.5;
    g.fillStyle = `rgb(${92 * v | 0},${128 * v | 0},${52 * v | 0})`;
    g.save(); g.translate(x, y); g.rotate(a);
    // hoja palmeada del plátano de sombra (5 lóbulos)
    g.beginPath();
    for (let k = 0; k <= 10; k++) { const ang = (k / 10) * Math.PI * 2; const rr = rad * (k % 2 ? 0.55 : 1); g.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr); }
    g.fill(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function frondTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#4a5a24'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(32, 0); g.lineTo(32, 256); g.stroke();
  for (let y = 8; y < 250; y += 5) {
    const w = 30 * Math.sin((y / 256) * Math.PI) + 3;
    g.strokeStyle = `rgb(${60 + (y % 20)},${90 + (y % 30)},${35})`; g.lineWidth = 2;
    g.beginPath(); g.moveTo(32, y); g.lineTo(32 - w, y + 14); g.moveTo(32, y); g.lineTo(32 + w, y + 14); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glowTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,0.45)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// ------------------------------------------------------------------ modelos compartidos
export interface PropKit {
  parts: Record<string, { geo: THREE.BufferGeometry; mat: THREE.Material }[]>;
  glowMat: THREE.MeshBasicMaterial;
  glowGeo: THREE.BufferGeometry;
  lampHeadMat: THREE.MeshStandardMaterial;
}

function windSway(mat: THREE.Material, amount: number) {
  mat.onBeforeCompile = (shader) => {
    patchShader(shader);
    shader.uniforms.uTime = atmo.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
          float sway = max(position.y - 2.5, 0.0) * ${amount.toFixed(3)};
          transformed.x += sin(uTime * 1.3 + ph) * sway + sin(uTime * 3.1 + ph * 2.0 + position.y) * sway * 0.3;
          transformed.z += cos(uTime * 1.1 + ph) * sway * 0.6;
        #endif`);
  };
}

export function makePropKit(bark: THREE.Texture, treeCards: number): PropKit {
  const metal = new THREE.MeshStandardMaterial({ color: 0x2c2f31, roughness: 0.45, metalness: 0.8 });
  const barkMat = new THREE.MeshStandardMaterial({ map: bark, color: 0xb8b0a0, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75, color: 0xd8e6b0 });
  windSway(leafMat, 0.02);
  const frondMat = new THREE.MeshStandardMaterial({ map: frondTexture(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 });
  windSway(frondMat, 0.03);
  const lampHeadMat = new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffb062, emissiveIntensity: 0, roughness: 0.3 });

  // plátano de sombra: tronco moteado, dos ramas y copa de tarjetas
  const trunk = new THREE.CylinderGeometry(0.12, 0.2, 5.2, 7, 1, true); trunk.translate(0, 2.6, 0);
  const branchA = new THREE.CylinderGeometry(0.06, 0.1, 2.6, 5, 1, true); branchA.rotateZ(0.6); branchA.translate(0.7, 5.6, 0);
  const branchB = new THREE.CylinderGeometry(0.06, 0.1, 2.4, 5, 1, true); branchB.rotateZ(-0.55); branchB.rotateY(2); branchB.translate(-0.4, 5.5, 0.5);
  const trunkGeo = mergeGeos([trunk, branchA, branchB]);
  const cards: THREE.BufferGeometry[] = [];
  const nCards = treeCards * 2;
  for (let i = 0; i < nCards; i++) {
    // tarjetas casi verticales repartidas en un elipsoide: copa con volumen desde cualquier ángulo
    const s = 2.4 + rand(i) * 1.6;
    const q = new THREE.PlaneGeometry(s, s * 0.9);
    const horizontal = i % 5 === 0;
    q.rotateX(horizontal ? -Math.PI / 2 + (rand(i + 3) - 0.5) * 0.5 : (rand(i + 3) - 0.5) * 0.9);
    q.rotateY(rand(i + 7) * Math.PI * 2);
    const a = rand(i + 11) * 6.28, r = Math.sqrt(rand(i + 13)) * 2.3;
    q.translate(Math.cos(a) * r, 6.4 + (rand(i + 17) - 0.5) * 2.6 + (horizontal ? 1.2 : 0), Math.sin(a) * r);
    cards.push(q);
  }
  const crownGeo = mergeGeos(cards);
  // palmera
  const palmTrunk = new THREE.CylinderGeometry(0.22, 0.3, 10, 8, 6, true); palmTrunk.translate(0, 5, 0);
  const fronds: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) {
    const f = new THREE.PlaneGeometry(1.1, 4.2, 1, 6);
    const pa = f.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < pa.count; v++) { const y = pa.getY(v) + 2.1; pa.setXYZ(v, pa.getX(v), y, -0.12 * y * y); }
    f.rotateX(-0.5 - rand(i) * 0.6);
    f.rotateY((i / 14) * Math.PI * 2);
    f.translate(0, 10, 0);
    fronds.push(f);
  }
  const frondGeo = mergeGeos(fronds);
  // farola: báculo con brazo y luminaria
  const pole = new THREE.CylinderGeometry(0.07, 0.11, 8, 6); pole.translate(0, 4, 0);
  const arm = new THREE.BoxGeometry(1.4, 0.08, 0.08); arm.translate(0.6, 7.9, 0);
  const poleGeo = mergeGeos([pole, arm]);
  const head = new THREE.BoxGeometry(0.7, 0.14, 0.3); head.translate(1.15, 7.8, 0);
  // semáforo
  const sPole = new THREE.CylinderGeometry(0.06, 0.07, 3.2, 6); sPole.translate(0, 1.6, 0);
  const sBox = new THREE.BoxGeometry(0.3, 0.9, 0.25); sBox.translate(0, 3.4, 0);
  const signalGeo = mergeGeos([sPole, sBox]);
  // banco
  const seat = new THREE.BoxGeometry(1.8, 0.06, 0.45); seat.translate(0, 0.45, 0);
  const back = new THREE.BoxGeometry(1.8, 0.4, 0.05); back.rotateX(-0.2); back.translate(0, 0.72, -0.22);
  const legs = new THREE.BoxGeometry(0.06, 0.45, 0.4); legs.translate(-0.8, 0.22, 0);
  const legs2 = legs.clone(); legs2.translate(1.6, 0, 0);
  const benchGeo = mergeGeos([seat, back, legs, legs2]);
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.7 });
  // papelera y contenedores
  const bin = new THREE.CylinderGeometry(0.22, 0.2, 0.8, 10); bin.translate(0, 0.9, 0);
  const binMat = new THREE.MeshStandardMaterial({ color: 0x5a6a4a, roughness: 0.5, metalness: 0.3 });
  // estación de bicis
  const bikeBar = new THREE.BoxGeometry(6, 0.9, 0.12); bikeBar.translate(0, 0.45, 0);
  const bikeMat = new THREE.MeshStandardMaterial({ color: 0xc8202a, roughness: 0.5 });
  // boca de metro: poste con rombo rojo
  const mPole = new THREE.CylinderGeometry(0.05, 0.05, 3, 6); mPole.translate(0, 1.5, 0);
  const mSign = new THREE.BoxGeometry(0.7, 0.7, 0.08); mSign.rotateZ(Math.PI / 4); mSign.translate(0, 3.2, 0);
  const metroMat = new THREE.MeshStandardMaterial({ color: 0xd8232a, emissive: 0x6a0a0a, roughness: 0.4 });

  const glowGeo = new THREE.PlaneGeometry(1, 1); glowGeo.rotateX(-Math.PI / 2);
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0xffa95a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });

  return {
    parts: {
      tree: [{ geo: trunkGeo, mat: barkMat }, { geo: crownGeo, mat: leafMat }],
      palm: [{ geo: palmTrunk, mat: barkMat }, { geo: frondGeo, mat: frondMat }],
      lamp: [{ geo: poleGeo, mat: metal }, { geo: head, mat: lampHeadMat }],
      signal: [{ geo: signalGeo, mat: metal }],
      bench: [{ geo: benchGeo, mat: benchMat }],
      bin: [{ geo: bin, mat: binMat }],
      bicing: [{ geo: bikeBar, mat: bikeMat }],
      metro: [{ geo: mergeGeos([mPole]), mat: metal }, { geo: mSign, mat: metroMat }],
    },
    glowMat, glowGeo, lampHeadMat,
  };
}

export function mergeGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const g0 of geos) {
    const g = g0.index ? g0 : g0;
    const base = p.length / 3;
    p.push(...(g.attributes.position.array as Float32Array));
    n.push(...(g.attributes.normal.array as Float32Array));
    uv.push(...(g.attributes.uv.array as Float32Array));
    if (g.index) for (const i of g.index.array) idx.push(base + i);
    else for (let i = 0; i < g.attributes.position.count; i++) idx.push(base + i);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(idx);
  out.computeBoundingSphere();
  return out;
}

/** Crea los InstancedMesh de un chunk a partir de sus puntos (coords locales del chunk, metros). */
export function buildProps(kit: PropKit, points: Record<string, [number, number][]>, y: number, lampDirs?: Map<number, number>, allShadows = true): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (const [kind, list] of Object.entries(points)) {
    const parts = kit.parts[kind];
    if (!parts || !list.length) continue;
    for (const part of parts) {
      const im = new THREE.InstancedMesh(part.geo, part.mat, list.length);
      list.forEach(([x, z], i) => {
        const r = rand(x * 3.1 + z * 7.7);
        const sc = kind === 'tree' ? 0.8 + r * 0.45 : kind === 'palm' ? 0.85 + r * 0.3 : 1;
        const yaw = kind === 'lamp' && lampDirs?.has(i) ? lampDirs.get(i)! : r * Math.PI * 2;
        q.setFromAxisAngle(up, yaw);
        s.set(sc, sc, sc);
        p.set(x, y, z);
        m.compose(p, q, s);
        im.setMatrixAt(i, m);
      });
      im.castShadow = kind === 'tree' || kind === 'palm' || (allShadows && kind !== 'bicing');
      im.receiveShadow = true;
      im.computeBoundingSphere();
      g.add(im);
    }
    if (kind === 'lamp') {
      const glow = new THREE.InstancedMesh(kit.glowGeo, kit.glowMat, list.length);
      list.forEach(([x, z], i) => {
        const yaw = lampDirs?.get(i) ?? rand(x * 3.1 + z * 7.7) * Math.PI * 2;
        p.set(x + Math.cos(yaw) * 1.1, y + 0.06, z - Math.sin(yaw) * 1.1);
        s.set(16, 1, 16);
        m.compose(p, q.identity(), s);
        glow.setMatrixAt(i, m);
      });
      glow.renderOrder = 2;
      glow.computeBoundingSphere();
      g.add(glow);
    }
  }
  return g;
}
