// Texturas: PBR de ambientCG (CC0) y procedurales propias (el panot de Barcelona).
import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const cache = new Map<string, THREE.Texture>();
let maxAniso = 4;
export const setMaxAnisotropy = (n: number) => { maxAniso = n; };

export function tex(path: string, srgb = false, repeat = true): THREE.Texture {
  const key = path + srgb;
  let t = cache.get(key);
  if (!t) {
    t = loader.load(`${import.meta.env.BASE_URL}textures/${path}`);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAniso;
    cache.set(key, t);
  }
  return t;
}

export interface PbrSet { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture }
export const pbr = (name: string): PbrSet => ({
  map: tex(`${name}_color.jpg`, true),
  normalMap: tex(`${name}_normal.jpg`),
  roughnessMap: tex(`${name}_rough.jpg`),
});

/** Promesa que se resuelve cuando todas las texturas pedidas hasta ahora han cargado. */
export function texturesReady(): Promise<void> {
  const list = [...cache.values()];
  return Promise.all(list.map((t) => new Promise<void>((res) => {
    if ((t.image as HTMLImageElement | undefined)?.complete) return res();
    const check = () => ((t.image as HTMLImageElement | undefined)?.complete ? res() : setTimeout(check, 50));
    check();
  }))).then(() => undefined);
}

function canvas(size: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const;
}

function heightToNormal(h: Float32Array, size: number, strength: number): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    const dx = h[y * size + ((x + 1) % size)] - h[y * size + ((x - 1 + size) % size)];
    const dy = h[((y + 1) % size) * size + x] - h[((y - 1 + size) % size) * size + x];
    const nx = -dx * strength, ny = -dy * strength, l = Math.hypot(nx, ny, 1);
    data[i * 4] = (nx / l * 0.5 + 0.5) * 255; data[i * 4 + 1] = (-ny / l * 0.5 + 0.5) * 255; data[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; data[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/**
 * Panot de la flor de Barcelona: baldosas de 20×20 cm cuyo dibujo forma una flor cada 2×2.
 * La textura cubre 0,8 m (4×4 baldosas).
 */
export function makePanot(): PbrSet & { size: number } {
  const S = 512, tiles = 4, T = S / tiles;
  const [c, g] = canvas(S);
  g.fillStyle = '#9d9a93';
  g.fillRect(0, 0, S, S);
  const h = new Float32Array(S * S).fill(1);
  // relieve: surcos de la flor y juntas
  const groove = (x: number, y: number, depth: number) => { const i = ((y + S) % S) * S + ((x + S) % S); h[i] = Math.min(h[i], 1 - depth); };
  let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let ty = 0; ty < tiles; ty++) for (let tx = 0; tx < tiles; tx++) {
    const v = 0.9 + rnd() * 0.2;
    g.fillStyle = `rgb(${157 * v | 0},${154 * v | 0},${147 * v | 0})`;
    g.fillRect(tx * T + 1, ty * T + 1, T - 2, T - 2);
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const lx = x % T, ly = y % T;
    if (lx < 2 || ly < 2) { groove(x, y, 0.9); continue; }
    // centro de flor en las esquinas pares de cada bloque de 2×2
    const fx = Math.round(x / (2 * T)) * 2 * T, fy = Math.round(y / (2 * T)) * 2 * T;
    const dx = x - fx, dy = y - fy, r = Math.hypot(dx, dy) / T; // en baldosas
    const a = Math.atan2(dy, dx);
    // círculo central y cuatro pétalos (rosa de 4 hojas) + círculos en el centro de cada baldosa
    const petal = Math.abs(Math.cos(2 * a));
    const petalEdge = Math.abs(r - (0.35 + 0.55 * petal));
    if (Math.abs(r - 0.18) < 0.025 || (r < 0.95 && petalEdge < 0.03)) groove(x, y, 0.55);
    const cx = Math.floor(x / T) * T + T / 2, cy = Math.floor(y / T) * T + T / 2;
    const rc = Math.hypot(x - cx, y - cy) / T;
    if (Math.abs(rc - 0.12) < 0.02) groove(x, y, 0.4);
  }
  // suciedad
  const img = g.getImageData(0, 0, S, S);
  for (let i = 0; i < S * S; i++) {
    const n = 0.92 + rnd() * 0.12;
    const k = h[i] < 1 ? 0.8 : 1;
    img.data[i * 4] *= n * k; img.data[i * 4 + 1] *= n * k; img.data[i * 4 + 2] *= n * k;
  }
  g.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;
  const [rc, rg] = canvas(64);
  rg.fillStyle = '#bbbbbb'; rg.fillRect(0, 0, 64, 64);
  const rough = new THREE.CanvasTexture(rc);
  rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
  return { map, normalMap: heightToNormal(h, S, 6), roughnessMap: rough, size: 0.8 };
}

/** Textura de ruido suave (para variaciones en shaders). */
export function makeNoiseTexture(size = 256): THREE.DataTexture {
  const d = new Uint8Array(size * size * 4);
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const base = new Float32Array(size * size).map(() => rnd());
  const at = (x: number, y: number) => base[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let s = 0, w = 0;
    for (let o = 0, sc = 32; o < 5; o++, sc /= 2) {
      const fx = x / sc, fy = y / sc, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const k = size / sc;
      const q = (a: number, b: number) => at(((a % k) + k) % k * sc | 0, ((b % k) + k) % k * sc | 0);
      const v = (q(ix, iy) * (1 - tx) + q(ix + 1, iy) * tx) * (1 - ty) + (q(ix, iy + 1) * (1 - tx) + q(ix + 1, iy + 1) * tx) * ty;
      const amp = 1 / (o + 1);
      s += v * amp; w += amp;
    }
    const v = (s / w) * 255;
    const i = (y * size + x) * 4;
    d[i] = v; d[i + 1] = at(x, y) * 255; d[i + 2] = at(x * 7, y * 3) * 255; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
