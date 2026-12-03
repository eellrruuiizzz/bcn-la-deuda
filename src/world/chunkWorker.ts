// Hilo en segundo plano: descarga un chunk, lo lee y genera su geometría (edificios y calles), para que
// el juego no dé tirones al moverse por la ciudad. Devuelve arrays transferibles (sin copias).
import type * as THREE from 'three';
import { buildBuildings } from './buildings';
import { buildRoads } from './roads';
import type { ChunkData } from './constants';

export interface SerGeo { attrs: Record<string, { array: Float32Array; size: number }>; index: Uint16Array | Uint32Array | null }
export interface ChunkResult {
  key: string; data: ChunkData;
  walls: SerGeo | null; roofs: SerGeo | null;
  balc: Float32Array; cv: Float32Array; ci: Uint32Array;
  roads: [string, SerGeo][];
}

function ser(g: THREE.BufferGeometry, transfer: ArrayBuffer[]): SerGeo {
  const attrs: SerGeo['attrs'] = {};
  for (const [k, a] of Object.entries(g.attributes)) {
    const arr = (a as THREE.BufferAttribute).array as Float32Array;
    attrs[k] = { array: arr, size: (a as THREE.BufferAttribute).itemSize };
    transfer.push(arr.buffer as ArrayBuffer);
  }
  const index = g.index ? (g.index.array as Uint16Array | Uint32Array) : null;
  if (index) transfer.push(index.buffer as ArrayBuffer);
  return { attrs, index };
}

self.onmessage = async (e: MessageEvent<{ key: string; url: string }>) => {
  const { key, url } = e.data;
  try {
    const data: ChunkData = await (await fetch(url)).json();
    const transfer: ArrayBuffer[] = [];
    let walls: SerGeo | null = null, roofs: SerGeo | null = null;
    let balc: Float32Array = new Float32Array(0), cv: Float32Array = new Float32Array(0), ci: Uint32Array = new Uint32Array(0);
    if (data.b.length) {
      const bm = buildBuildings(data.b);
      walls = ser(bm.walls, transfer); roofs = ser(bm.roofs, transfer);
      balc = bm.balconies; cv = bm.colliderVerts; ci = bm.colliderIdx;
      transfer.push(balc.buffer as ArrayBuffer, cv.buffer as ArrayBuffer, ci.buffer as ArrayBuffer);
    }
    const roads: [string, SerGeo][] = [];
    for (const [k, g] of buildRoads(data)) roads.push([k, ser(g, transfer)]);
    const res: ChunkResult = { key, data, walls, roofs, balc, cv, ci, roads };
    (self as unknown as Worker).postMessage(res, transfer);
  } catch (err) {
    (self as unknown as Worker).postMessage({ key, error: String(err) });
  }
};
