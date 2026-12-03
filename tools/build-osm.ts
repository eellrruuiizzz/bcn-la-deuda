// Convierte los datos reales de OpenStreetMap de una zona en chunks para el juego.
//   npm run data            (usa tools/cache/tiles, descargadas con tools/fetch-osm.sh)
//
// Salida en public/data/zone1/: manifest.json, chunk_<cx>_<cz>.json, grid.bin, minimap.json
import proj4 from 'proj4';
import { mkdirSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseOsmDir, type OsmData, type Tags, type OWay } from './osm-parse.ts';
import {
  ORIGIN_E, ORIGIN_N, CHUNK_SIZE, GRID_RES, LAND_Y, DM,
  Style, RoadKind, AreaKind,
  type ChunkData, type ChunkBuilding, type ChunkRoad, type ZoneManifest,
} from '../src/world/constants.ts';

type P = [number, number]; // x, z (metros, coords del juego)

const ZONE = {
  id: 1,
  name: 'El centro y el mar',
  latMin: 41.364, lonMin: 2.156, latMax: 41.394, lonMax: 2.202,
  tiles: 'tools/cache/tiles',
  out: 'public/data/zone1',
  spawn: { lat: 41.37655, lon: 2.17905 }, // Passeig de Colom, junto a Drassanes
};

const utm = proj4('EPSG:4326', '+proj=utm +zone=31 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs');
const project = (lat: number, lon: number): P => {
  const [e, n] = utm.forward([lon, lat]);
  return [e - ORIGIN_E, -(n - ORIGIN_N)];
};

// ---------------------------------------------------------------- utilidades geométricas
const shoelace = (r: P[]) => {
  let s = 0;
  for (let i = 0, n = r.length; i < n; i++) {
    const a = r[i], b = r[(i + 1) % n];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
};
/** Exterior: en sentido antihorario visto desde arriba (norte arriba) => shoelace en (x,z) negativo. */
const orientOuter = (r: P[]) => (shoelace(r) > 0 ? r.reverse() : r);
const orientInner = (r: P[]) => (shoelace(r) < 0 ? r.reverse() : r);

const centroid = (r: P[]): P => {
  let x = 0, z = 0;
  for (const p of r) { x += p[0]; z += p[1]; }
  return [x / r.length, z / r.length];
};

function pointInRing(p: P, r: P[]) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j];
    if ((zi > p[1]) !== (zj > p[1]) && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function distPointSeg(p: P, a: P, b: P) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  const x = a[0] + t * dx - p[0], z = a[1] + t * dz - p[1];
  return Math.sqrt(x * x + z * z);
}

/** Simplifica quitando vértices casi colineales (<= tol metros). */
function simplifyRing(r: P[], tol = 0.15): P[] {
  if (r.length <= 4) return r;
  const out: P[] = [];
  for (let i = 0; i < r.length; i++) {
    const a = r[(i - 1 + r.length) % r.length], b = r[i], c = r[(i + 1) % r.length];
    if (distPointSeg(b, a, c) > tol) out.push(b);
  }
  return out.length >= 3 ? out : r;
}

const parseNum = (s?: string): number | undefined => {
  if (!s) return undefined;
  const m = s.replace(',', '.').match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : undefined;
};

/** Hash determinista para variaciones. */
const hash = (n: number) => {
  let x = (n ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

// ---------------------------------------------------------------- carga
console.time('parse');
const osm: OsmData = parseOsmDir(ZONE.tiles);
console.timeEnd('parse');
console.log(`nodos ${osm.nodes.size}, vías ${osm.ways.size}, relaciones ${osm.rels.size}`);

const nodeXZ = new Map<number, P>();
const nxz = (id: number): P | undefined => {
  let p = nodeXZ.get(id);
  if (!p) {
    const n = osm.nodes.get(id);
    if (!n) return undefined;
    p = project(n.lat, n.lon);
    nodeXZ.set(id, p);
  }
  return p;
};
const wayPts = (w: OWay): P[] | undefined => {
  const pts: P[] = [];
  for (const id of w.nodes) {
    const p = nxz(id);
    if (!p) return undefined;
    pts.push(p);
  }
  return pts;
};
const isClosed = (w: OWay) => w.nodes.length > 3 && w.nodes[0] === w.nodes[w.nodes.length - 1];

/** Une vías por sus extremos para formar anillos cerrados (multipolígonos). */
function assembleRings(wayIds: number[]): P[][] {
  const segs: number[][] = [];
  for (const id of wayIds) {
    const w = osm.ways.get(id);
    if (w && w.nodes.length >= 2) segs.push([...w.nodes]);
  }
  const rings: P[][] = [];
  while (segs.length) {
    let cur = segs.shift()!;
    let guard = 0;
    while (cur[0] !== cur[cur.length - 1] && guard++ < 1000) {
      const end = cur[cur.length - 1];
      const i = segs.findIndex((s) => s[0] === end || s[s.length - 1] === end);
      if (i < 0) break;
      const s = segs.splice(i, 1)[0];
      if (s[0] !== end) s.reverse();
      cur = cur.concat(s.slice(1));
    }
    if (cur[0] === cur[cur.length - 1] && cur.length > 3) {
      const pts = cur.slice(0, -1).map(nxz);
      if (pts.every(Boolean)) rings.push(pts as P[]);
    }
  }
  return rings;
}

interface Poly { outer: P[]; inners: P[][]; tags: Tags; id: number }
function polysOf(filter: (t: Tags) => boolean): Poly[] {
  const out: Poly[] = [];
  for (const w of osm.ways.values()) {
    if (!filter(w.tags) || !isClosed(w)) continue;
    const pts = wayPts(w);
    if (!pts) continue;
    out.push({ outer: orientOuter(pts.slice(0, -1)), inners: [], tags: w.tags, id: w.id });
  }
  for (const r of osm.rels.values()) {
    if (r.tags.type !== 'multipolygon' || !filter(r.tags)) continue;
    const outers = assembleRings(r.members.filter((m) => m.type === 'way' && m.role !== 'inner').map((m) => m.ref));
    const inners = assembleRings(r.members.filter((m) => m.type === 'way' && m.role === 'inner').map((m) => m.ref));
    for (const o of outers) {
      const oo = orientOuter(o);
      out.push({ outer: oo, inners: inners.filter((i) => pointInRing(i[0], oo)).map(orientInner), tags: r.tags, id: r.id + 1e10 });
    }
  }
  return out;
}

// ---------------------------------------------------------------- límites de la zona
const corners = [
  project(ZONE.latMin, ZONE.lonMin), project(ZONE.latMin, ZONE.lonMax),
  project(ZONE.latMax, ZONE.lonMin), project(ZONE.latMax, ZONE.lonMax),
];
const bounds = {
  minX: Math.max(corners[0][0], corners[2][0]) + 20,
  maxX: Math.min(corners[1][0], corners[3][0]) - 20,
  minZ: Math.max(corners[2][1], corners[3][1]) + 20,
  maxZ: Math.min(corners[0][1], corners[1][1]) - 20,
};
bounds.minX = Math.ceil(bounds.minX / GRID_RES) * GRID_RES;
bounds.minZ = Math.ceil(bounds.minZ / GRID_RES) * GRID_RES;
bounds.maxX = Math.floor(bounds.maxX / GRID_RES) * GRID_RES;
bounds.maxZ = Math.floor(bounds.maxZ / GRID_RES) * GRID_RES;
console.log('límites', bounds);
const inBounds = (p: P, m = 0) => p[0] >= bounds.minX - m && p[0] <= bounds.maxX + m && p[1] >= bounds.minZ - m && p[1] <= bounds.maxZ + m;

// ---------------------------------------------------------------- barrios (estilo de fachada)
function styleAt(p: P, t: Tags): number {
  const b = t.building ?? t['building:part'] ?? '';
  if (['church', 'cathedral', 'chapel', 'basilica'].includes(b) || t.amenity === 'place_of_worship') return Style.Church;
  if (['industrial', 'warehouse', 'hangar', 'service', 'transportation', 'shed'].includes(b)) return Style.Industrial;
  // Polígonos de barrio en coordenadas del juego, trazados sobre sus calles límite reales
  // (Rambla, Via Laietana, Paral·lel, Rondas, Pg. Colom). Ver PROGRESO.md.
  if (pointInRing(p, DISTRICTS.raval)) return Style.Raval;
  if (pointInRing(p, DISTRICTS.gotic)) return Style.Gotic;
  if (pointInRing(p, DISTRICTS.born)) return Style.Born;
  if (pointInRing(p, DISTRICTS.barceloneta)) {
    if (['office', 'hotel', 'commercial', 'university', 'hospital'].includes(b)) return Style.Modern;
    return Style.Barceloneta;
  }
  if (p[0] < 1060 && p[1] > -760) return Style.PobleSec;
  if (p[1] < -1900 || p[0] < 110) return Style.Eixample;
  return Style.Modern;
}

const DISTRICTS: Record<string, P[]> = {
  // Pl. Universitat, Pl. Catalunya, Colom, Drassanes, Ronda Sant Pau/Paral·lel, Mercat de Sant Antoni
  raval: [[103, -1968], [605, -2052], [1240, -800], [1053, -748], [426, -754], [0, -1150]],
  // Pl. Catalunya, Urquinaona, Via Laietana (mar), Colom
  gotic: [[605, -2052], [892, -2282], [1461, -1444], [1240, -800]],
  // Urquinaona, Arc de Triomf, Ciutadella (oeste), Pla de Palau, Via Laietana (mar)
  born: [[892, -2282], [1496, -2487], [1720, -2200], [1900, -1700], [1461, -1444]],
  barceloneta: [[2004, -1660], [2364, -1660], [2524, -780], [2064, -780]],
};

const STYLE_DEFAULTS: Record<number, { floorsMin: number; floorsMax: number; floorH: number }> = {
  [Style.Eixample]: { floorsMin: 6, floorsMax: 8, floorH: 3.4 },
  [Style.Raval]: { floorsMin: 4, floorsMax: 7, floorH: 3.1 },
  [Style.Gotic]: { floorsMin: 4, floorsMax: 6, floorH: 3.3 },
  [Style.Born]: { floorsMin: 4, floorsMax: 6, floorH: 3.3 },
  [Style.Barceloneta]: { floorsMin: 4, floorsMax: 5, floorH: 3.0 },
  [Style.Modern]: { floorsMin: 3, floorsMax: 8, floorH: 3.6 },
  [Style.PobleSec]: { floorsMin: 4, floorsMax: 7, floorH: 3.1 },
  [Style.Church]: { floorsMin: 5, floorsMax: 7, floorH: 4.5 },
  [Style.Industrial]: { floorsMin: 1, floorsMax: 3, floorH: 5 },
};

// ---------------------------------------------------------------- edificios
console.time('edificios');
interface Bld { outer: P[]; inners: P[][]; h: number; m: number; f: number; s: number; c: number; id: number; party: boolean[]; cen: P }
const isBuilding = (t: Tags) => !!(t.building || t['building:part']) && t.building !== 'no' && t['building:part'] !== 'no' && t.location !== 'underground' && t.building !== 'construction';
const rawB = polysOf(isBuilding);
const parts = rawB.filter((b) => b.tags['building:part']);
const outlines = rawB.filter((b) => !b.tags['building:part']);
// Si un edificio tiene partes dentro, se dibujan las partes (llevan sus alturas) y no el contorno.
const partCentroids = parts.map((p) => centroid(p.outer));
const buildings: Bld[] = [];
const colourOf = (s?: string): number => {
  if (!s) return 0;
  const named: Record<string, number> = { white: 0xeeeae2, beige: 0xd9c7a3, brown: 0x8a6a4a, grey: 0x9a9a96, gray: 0x9a9a96, yellow: 0xd9c27a, red: 0xa04a3a, orange: 0xc98a4a, pink: 0xd8a8a0, cream: 0xe8dcc0, ochre: 0xc49a5a };
  if (s.startsWith('#') && (s.length === 7 || s.length === 4)) {
    const h = s.length === 4 ? s.slice(1).split('').map((c) => c + c).join('') : s.slice(1);
    return parseInt(h, 16) || 0;
  }
  return named[s.toLowerCase()] ?? 0;
};
for (const b of [...outlines, ...parts]) {
  const cen = centroid(b.outer);
  if (!inBounds(cen, 50)) continue;
  if (!b.tags['building:part']) {
    let hasParts = false;
    for (const pc of partCentroids) if (pointInRing(pc, b.outer)) { hasParts = true; break; }
    if (hasParts) continue;
  }
  const t = b.tags;
  const s = styleAt(cen, t);
  const def = STYLE_DEFAULTS[s];
  const levels = parseNum(t['building:levels']);
  const roofLevels = parseNum(t['roof:levels']) ?? 0;
  let h = parseNum(t.height);
  let floors = levels;
  if (h === undefined) {
    if (levels !== undefined) h = levels * def.floorH + 1.2 + roofLevels * 2.6;
    else {
      floors = Math.round(def.floorsMin + hash(b.id) * (def.floorsMax - def.floorsMin));
      h = floors * def.floorH + 1.2;
    }
  }
  if (floors === undefined) floors = Math.max(1, Math.round((h - 1.2) / def.floorH));
  let m = parseNum(t.min_height) ?? (parseNum(t['building:min_level']) !== undefined ? parseNum(t['building:min_level'])! * def.floorH : 0);
  if (t.building === 'roof' || t['building:part'] === 'roof') { m = Math.max(m, h - 0.6); if (h < 3) { h = 4.5; m = 3.9; } }
  if (t.building === 'ruins') { h = Math.min(h, 6); }
  if (h - m < 0.3) continue;
  const outer = simplifyRing(b.outer);
  if (Math.abs(shoelace(outer)) < 4) continue;
  buildings.push({
    outer, inners: b.inners.map((r) => simplifyRing(r)), h, m, f: Math.round(floors), s,
    c: colourOf(t['building:colour'] ?? t['colour']), id: b.id, party: new Array(outer.length).fill(false), cen,
  });
}

// Paredes medianeras: aristas pegadas a otro edificio (no llevan ventanas).
{
  const CELL = 12;
  const grid = new Map<string, number[]>();
  const key = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  buildings.forEach((b, bi) => {
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const [x, z] of b.outer) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
    for (let gx = Math.floor(minX / CELL); gx <= Math.floor(maxX / CELL); gx++)
      for (let gz = Math.floor(minZ / CELL); gz <= Math.floor(maxZ / CELL); gz++) {
        const k = `${gx},${gz}`;
        let l = grid.get(k);
        if (!l) grid.set(k, (l = []));
        l.push(bi);
      }
  });
  for (let bi = 0; bi < buildings.length; bi++) {
    const b = buildings[bi];
    const n = b.outer.length;
    for (let i = 0; i < n; i++) {
      const a = b.outer[i], c = b.outer[(i + 1) % n];
      const dx = c[0] - a[0], dz = c[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      // normal exterior (ver constants.ts): (-dz, dx)/len
      const nx = -dz / len, nz = dx / len;
      let hits = 0;
      for (const t of [0.25, 0.5, 0.75]) {
        const p: P = [a[0] + dx * t + nx * 0.6, a[1] + dz * t + nz * 0.6];
        const cand = grid.get(key(p[0], p[1])) ?? [];
        for (const oi of cand) {
          if (oi === bi) continue;
          const o = buildings[oi];
          if (o.m > 0.5) continue; // pasajes elevados no tapan
          if (pointInRing(p, o.outer)) { hits++; break; }
        }
      }
      if (hits >= 2) b.party[i] = true;
    }
  }
}
console.timeEnd('edificios');
console.log('edificios', buildings.length, 'partes', parts.length);

// ---------------------------------------------------------------- calles
console.time('calles');
interface Road { kind: number; w: number; oneway: number; name: string; layer: number; br: number; pts: P[]; nodes: number[]; lanes: number }
const roads: Road[] = [];
const crossingWays: P[][] = [];
const ROAD_MAP: Record<string, number> = {
  motorway: RoadKind.Motorway, trunk: RoadKind.Motorway, motorway_link: RoadKind.Primary, trunk_link: RoadKind.Primary,
  primary: RoadKind.Primary, primary_link: RoadKind.Primary, secondary: RoadKind.Secondary, secondary_link: RoadKind.Secondary,
  tertiary: RoadKind.Tertiary, tertiary_link: RoadKind.Tertiary, unclassified: RoadKind.Residential, residential: RoadKind.Residential,
  service: RoadKind.Service, living_street: RoadKind.Living, pedestrian: RoadKind.Pedestrian, footway: RoadKind.Footway,
  cycleway: RoadKind.Cycleway, steps: RoadKind.Steps, path: RoadKind.Path, track: RoadKind.Service, construction: RoadKind.Residential,
};
const LANE_W = 3.25;
for (const w of osm.ways.values()) {
  const t = w.tags;
  const kind = ROAD_MAP[t.highway ?? ''];
  if (kind === undefined) continue;
  if (t.area === 'yes') continue;
  if (t.indoor === 'yes' || t.level && Number(t.level) < 0) continue;
  const pts = wayPts(w);
  if (!pts || pts.length < 2) continue;
  if (!pts.some((p) => inBounds(p, 30))) continue;
  if (kind === RoadKind.Footway && (t.footway === 'crossing' || t.crossing)) { crossingWays.push(pts); continue; }
  if (kind === RoadKind.Footway && (t.footway === 'sidewalk')) continue; // la acera ya es el suelo
  if (kind === RoadKind.Cycleway && t.cycleway === 'crossing') continue;
  const oneway = t.oneway === 'yes' || t.oneway === '1' || t.junction === 'roundabout' || kind === RoadKind.Motorway && t.oneway !== 'no' ? 1 : t.oneway === '-1' ? -1 : 0;
  let lanes = parseNum(t.lanes) ?? 0;
  if (!lanes) {
    lanes = kind === RoadKind.Motorway ? (oneway ? 3 : 4) : kind === RoadKind.Primary ? (oneway ? 3 : 4) : kind === RoadKind.Secondary ? (oneway ? 2 : 2) : kind <= RoadKind.Residential ? (oneway ? 1 : 2) : 1;
  }
  let width = parseNum(t.width);
  if (!width || width > 60) {
    switch (kind) {
      case RoadKind.Living: width = 4.5; break;
      case RoadKind.Pedestrian: width = 6; break;
      case RoadKind.Footway: width = 2.4; break;
      case RoadKind.Cycleway: width = 2.2; break;
      case RoadKind.Steps: width = 3; break;
      case RoadKind.Path: width = 1.8; break;
      case RoadKind.Service: width = 3.6; break;
      default: width = lanes * LANE_W + (kind <= RoadKind.Primary && !oneway ? 1 : 0);
    }
  }
  if (kind === RoadKind.Residential && width > 6.5 && !t.lanes) width = Math.min(width, lanes * 3.1);
  const tunnel = t.tunnel === 'yes' || t.tunnel === 'building_passage' || t.covered === 'yes' || t.tunnel === 'covered';
  const br = tunnel ? -1 : t.bridge && t.bridge !== 'no' ? 1 : 0;
  const p2 = oneway === -1 ? pts.slice().reverse() : pts;
  roads.push({
    kind, w: width, oneway: oneway ? 1 : 0, name: t.name ?? '', layer: parseNum(t.layer) ?? 0, br,
    pts: p2, nodes: oneway === -1 ? w.nodes.slice().reverse() : w.nodes, lanes,
  });
}
// Cruces: nodos compartidos por 2+ calles de coches (o extremos)
const nodeUse = new Map<number, { count: number; w: number }>();
for (const r of roads) {
  if (r.kind > RoadKind.Living || r.br === -1) continue;
  r.nodes.forEach((id, i) => {
    const u = nodeUse.get(id) ?? { count: 0, w: 0 };
    u.count += i === 0 || i === r.nodes.length - 1 ? 1 : 2;
    u.w = Math.max(u.w, r.w);
    nodeUse.set(id, u);
  });
}
const crossings: [P, number][] = [];
for (const [id, u] of nodeUse) if (u.count >= 3) { const p = nxz(id); if (p) crossings.push([p, u.w / 2 + 1.5]); }
console.timeEnd('calles');
console.log('calles', roads.length, 'cruces', crossings.length, 'pasos de cebra', crossingWays.length);

// ---------------------------------------------------------------- áreas
const areaKindOf = (t: Tags): number | undefined => {
  if (t.highway === 'pedestrian' || t.place === 'square' || t['area:highway'] === 'pedestrian' || t.highway === 'footway' && t.area === 'yes') return AreaKind.Plaza;
  if (t['area:highway'] && ['primary', 'secondary', 'tertiary', 'residential', 'trunk', 'unclassified', 'service', 'living_street'].includes(t['area:highway'])) return AreaKind.Asphalt;
  if (t.natural === 'beach' || t.natural === 'sand') return AreaKind.Sand;
  if (t.natural === 'water' || t.water || t.amenity === 'fountain') return AreaKind.Water;
  if (t.leisure === 'park' || t.leisure === 'garden' || t.landuse === 'grass' || t.landuse === 'recreation_ground' || t.landuse === 'village_green' || t.natural === 'wood' || t.natural === 'scrub' || t.landuse === 'forest' || t.landuse === 'flowerbed') return AreaKind.Grass;
  if (t.amenity === 'parking' && t.parking !== 'underground' && t.parking !== 'multi-storey') return AreaKind.Parking;
  if (t.leisure === 'pitch' || t.leisure === 'playground') return AreaKind.Pitch;
  if (t.man_made === 'pier' || t.man_made === 'breakwater' || t.man_made === 'groyne') return AreaKind.Pier;
  return undefined;
};
const areas = polysOf((t) => areaKindOf(t) !== undefined && !t.building)
  .map((p) => ({ ...p, kind: areaKindOf(p.tags)!, outer: simplifyRing(p.outer, 0.1) }))
  .filter((a) => inBounds(centroid(a.outer), 100));
// muelles lineales -> polígono con ancho
for (const w of osm.ways.values()) {
  const t = w.tags;
  if (!(t.man_made === 'pier' || t.man_made === 'breakwater' || t.man_made === 'groyne') || isClosed(w)) continue;
  const pts = wayPts(w);
  if (!pts) continue;
  const half = (parseNum(t.width) ?? (t.man_made === 'pier' ? 4 : 8)) / 2;
  const left: P[] = [], right: P[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l * half, nz = dx / l * half;
    left.push([pts[i][0] + nx, pts[i][1] + nz]);
    right.push([pts[i][0] - nx, pts[i][1] - nz]);
  }
  areas.push({ outer: orientOuter([...left, ...right.reverse()]), inners: [], tags: t, id: w.id, kind: AreaKind.Pier });
}
console.log('áreas', areas.length);

// ---------------------------------------------------------------- costa -> tierra / mar
console.time('costa');
// Trabajamos en coordenadas "mapa" (x, n) con n = -z, donde la costa deja la tierra a la izquierda.
type Q = [number, number];
const R = { x0: bounds.minX, x1: bounds.maxX, y0: -bounds.maxZ, y1: -bounds.minZ };
const coastWays = [...osm.ways.values()].filter((w) => w.tags.natural === 'coastline');
// encadenar
const chains: number[][] = coastWays.map((w) => [...w.nodes]);
let merged = true;
while (merged) {
  merged = false;
  outer: for (let i = 0; i < chains.length; i++) {
    const a = chains[i];
    if (a[0] === a[a.length - 1]) continue;
    for (let j = 0; j < chains.length; j++) {
      if (i === j) continue;
      const b = chains[j];
      if (a[a.length - 1] === b[0]) { chains[i] = a.concat(b.slice(1)); chains.splice(j, 1); merged = true; break outer; }
    }
  }
}
const toQ = (id: number): Q | undefined => { const p = nxz(id); return p ? [p[0], -p[1]] : undefined; };
const inR = (q: Q) => q[0] >= R.x0 && q[0] <= R.x1 && q[1] >= R.y0 && q[1] <= R.y1;
const perim = 2 * (R.x1 - R.x0) + 2 * (R.y1 - R.y0);
/** Parámetro sobre el borde, en sentido antihorario desde la esquina inferior izquierda. */
const tOf = (q: Q): number => {
  const W = R.x1 - R.x0, H = R.y1 - R.y0, e = 0.01;
  if (Math.abs(q[1] - R.y0) < e) return q[0] - R.x0;
  if (Math.abs(q[0] - R.x1) < e) return W + (q[1] - R.y0);
  if (Math.abs(q[1] - R.y1) < e) return W + H + (R.x1 - q[0]);
  return 2 * W + H + (R.y1 - q[1]);
};
const cornerTs = () => {
  const W = R.x1 - R.x0, H = R.y1 - R.y0;
  return [
    { t: W, q: [R.x1, R.y0] as Q }, { t: W + H, q: [R.x1, R.y1] as Q }, { t: 2 * W + H, q: [R.x0, R.y1] as Q }, { t: perim, q: [R.x0, R.y0] as Q },
  ];
};
function clipSeg(a: Q, b: Q): [Q, Q] | null {
  let t0 = 0, t1 = 1;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const p = [-dx, dx, -dy, dy], q = [a[0] - R.x0, R.x1 - a[0], a[1] - R.y0, R.y1 - a[1]];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i] < 0) return null; continue; }
    const r = q[i] / p[i];
    if (p[i] < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  return [[a[0] + t0 * dx, a[1] + t0 * dy], [a[0] + t1 * dx, a[1] + t1 * dy]];
}
const snapToEdge = (q: Q): Q => {
  const d = [q[1] - R.y0, R.x1 - q[0], R.y1 - q[1], q[0] - R.x0];
  const i = d.indexOf(Math.min(...d));
  return i === 0 ? [q[0], R.y0] : i === 1 ? [R.x1, q[1]] : i === 2 ? [q[0], R.y1] : [R.x0, q[1]];
};
const pieces: Q[][] = [];
const landRingsQ: Q[][] = [];
const coastSegsAll: [P, P][] = [];
for (const ch of chains) {
  const pts = ch.map(toQ).filter(Boolean) as Q[];
  for (let i = 0; i + 1 < pts.length; i++) coastSegsAll.push([[pts[i][0], -pts[i][1]], [pts[i + 1][0], -pts[i + 1][1]]]);
  if (ch[0] === ch[ch.length - 1]) {
    if (pts.every(inR)) landRingsQ.push(pts.slice(0, -1));
    else {
      // anillo que cruza el borde: tratarlo como cadena abierta empezando fuera
      const k = pts.findIndex((q) => !inR(q));
      const rot = pts.slice(k, -1).concat(pts.slice(0, k + 1));
      pts.length = 0; pts.push(...rot);
    }
    if (pts.every(inR)) continue;
  }
  let cur: Q[] | null = null;
  if (inR(pts[0])) cur = [snapToEdge(pts[0]), pts[0]];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1];
    const c = clipSeg(a, b);
    if (!c) continue;
    if (!inR(a) || !cur) { cur = [c[0]]; }
    cur.push(c[1]);
    if (!inR(b)) { pieces.push(cur); cur = null; }
  }
  if (cur) { cur.push(snapToEdge(cur[cur.length - 1])); pieces.push(cur); }
}
// cerrar piezas recorriendo el borde en sentido antihorario
{
  const used = new Array(pieces.length).fill(false);
  for (let s = 0; s < pieces.length; s++) {
    if (used[s]) continue;
    const ring: Q[] = [];
    let i = s;
    for (let guard = 0; guard < 100; guard++) {
      used[i] = true;
      ring.push(...pieces[i]);
      const te = tOf(pieces[i][pieces[i].length - 1]);
      let best = -1, bestD = Infinity;
      for (let j = 0; j < pieces.length; j++) {
        if (used[j] && j !== s) continue;
        const d = (tOf(pieces[j][0]) - te + perim) % perim;
        if (d < bestD) { bestD = d; best = j; }
      }
      // esquinas entre te y la entrada siguiente
      const cs = cornerTs();
      const corn: { d: number; q: Q }[] = [];
      for (const c of cs) {
        const ct = c.t % perim;
        const d = (ct - te + perim) % perim;
        if (d > 0 && d < bestD) corn.push({ d, q: c.q });
      }
      corn.sort((a, b) => a.d - b.d).forEach((c) => ring.push(c.q));
      if (best === s || best < 0) break;
      i = best;
    }
    landRingsQ.push(ring);
  }
}
const landRings: P[][] = landRingsQ.map((r) => r.map(([x, n]) => [x, -n] as P));
console.log('anillos de tierra', landRings.length, 'piezas', pieces.length);

// ---------------------------------------------------------------- rejilla de terreno
const nx = Math.round((bounds.maxX - bounds.minX) / GRID_RES) + 1;
const nz = Math.round((bounds.maxZ - bounds.minZ) / GRID_RES) + 1;
const mask = new Uint8Array(nx * nz); // 0 mar, 1 tierra, 2 playa, 3 muelle
function fillRings(rings: P[][], value: number, target: Uint8Array, onlyIf?: (old: number) => boolean) {
  for (let j = 0; j < nz; j++) {
    const z = bounds.minZ + j * GRID_RES;
    const xs: number[] = [];
    for (const r of rings) {
      for (let i = 0, k = r.length - 1; i < r.length; k = i++) {
        const [xi, zi] = r[i], [xk, zk] = r[k];
        if ((zi > z) !== (zk > z)) xs.push(xi + ((z - zi) * (xk - xi)) / (zk - zi));
      }
    }
    xs.sort((a, b) => a - b);
    for (let q = 0; q + 1 < xs.length; q += 2) {
      const i0 = Math.max(0, Math.ceil((xs[q] - bounds.minX) / GRID_RES));
      const i1 = Math.min(nx - 1, Math.floor((xs[q + 1] - bounds.minX) / GRID_RES));
      for (let i = i0; i <= i1; i++) {
        const idx = j * nx + i;
        if (!onlyIf || onlyIf(target[idx])) target[idx] = value;
      }
    }
  }
}
fillRings(landRings, 1, mask);
const beachRings = areas.filter((a) => a.kind === AreaKind.Sand).map((a) => a.outer);
for (const a of areas.filter((a) => a.kind === AreaKind.Pier)) fillRings([a.outer], 3, mask, (o) => o === 0);
const beachMask = new Uint8Array(nx * nz);
fillRings(beachRings, 1, beachMask);
for (let i = 0; i < mask.length; i++) if (beachMask[i] && mask[i] === 1) mask[i] = 2;

// distancias a la costa (solo en una franja) y tipo de costa (playa o muelle)
const BAND = 90;
const dist = new Float32Array(nx * nz).fill(BAND);
const nearBeach = new Uint8Array(nx * nz);
const coastIsBeach = (a: P, b: P) => {
  const m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  for (const r of beachRings) {
    if (pointInRing(m, r)) return true;
    for (let i = 0; i < r.length; i++) if (distPointSeg(m, r[i], r[(i + 1) % r.length]) < 6) return true;
  }
  return false;
};
const quayWalls: P[][] = [];
{
  let curWall: P[] | null = null;
  for (const [a, b] of coastSegsAll) {
    if (!inBounds(a, BAND) && !inBounds(b, BAND)) { curWall = null; continue; }
    const beach = coastIsBeach(a, b);
    if (!beach) {
      if (curWall && curWall[curWall.length - 1][0] === a[0] && curWall[curWall.length - 1][1] === a[1]) curWall.push(b);
      else { curWall = [a, b]; quayWalls.push(curWall); }
    } else curWall = null;
    const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - BAND - bounds.minX) / GRID_RES));
    const i1 = Math.min(nx - 1, Math.ceil((Math.max(a[0], b[0]) + BAND - bounds.minX) / GRID_RES));
    const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - BAND - bounds.minZ) / GRID_RES));
    const j1 = Math.min(nz - 1, Math.ceil((Math.max(a[1], b[1]) + BAND - bounds.minZ) / GRID_RES));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const idx = j * nx + i;
      const d = distPointSeg([bounds.minX + i * GRID_RES, bounds.minZ + j * GRID_RES], a, b);
      if (d < dist[idx]) { dist[idx] = d; nearBeach[idx] = beach ? 1 : 0; }
    }
  }
}
const heights = new Int8Array(nx * nz);
const smooth = (e0: number, e1: number, x: number) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
for (let i = 0; i < mask.length; i++) {
  let h: number;
  const d = dist[i];
  if (mask[i] === 1 || mask[i] === 3) h = LAND_Y;
  // la arena cruza el nivel del mar exactamente sobre la línea de costa real (orilla suave, sin escalones)
  else if (mask[i] === 2) h = Math.min(LAND_Y, 0.035 * d + (LAND_Y - 0.035 * 55) * smooth(0, 55, d));
  else if (d >= BAND) h = -11; // mar abierto / centro de las dársenas
  else if (nearBeach[i]) h = -Math.min(d * 0.045 + Math.max(0, d - 30) * 0.1, 11); // playa: pendiente suave
  else h = -Math.min(1.5 + d * 2, 10.5); // muelle: cae en vertical
  heights[i] = Math.max(-127, Math.min(127, Math.round(h * 10)));
}
console.timeEnd('costa');

// ---------------------------------------------------------------- puntos
const pts: Record<string, P[]> = { tree: [], palm: [], lamp: [], signal: [], bench: [], bin: [], metro: [], bicing: [], bus: [] };
const pois: [P, string, string][] = [];
for (const n of osm.nodes.values()) {
  const t = n.tags;
  if (!t) continue;
  const p = nxz(n.id)!;
  if (!inBounds(p, 10)) continue;
  if (t.natural === 'tree') {
    const g = `${t.genus ?? ''} ${t.species ?? ''} ${t.taxon ?? ''} ${t['species:es'] ?? ''}`.toLowerCase();
    (/(phoenix|washingtonia|palm|palmera|trachycarpus|chamaerops|butia|syagrus)/.test(g) ? pts.palm : pts.tree).push(p);
  } else if (t.highway === 'street_lamp') pts.lamp.push(p);
  else if (t.highway === 'traffic_signals') pts.signal.push(p);
  else if (t.amenity === 'bench') pts.bench.push(p);
  else if (t.amenity === 'waste_basket') pts.bin.push(p);
  else if (t.railway === 'subway_entrance') { pts.metro.push(p); pois.push([p, 'metro', t.name ?? '']); }
  else if (t.amenity === 'bicycle_rental') pts.bicing.push(p);
  else if (t.highway === 'bus_stop') pts.bus.push(p);
  if (t.name && (t.shop || ['bar', 'restaurant', 'cafe', 'fast_food', 'pharmacy', 'bank', 'police', 'fuel'].includes(t.amenity) || t.tourism || t.historic)) {
    pois.push([p, t.shop ? 'shop' : t.amenity ?? t.tourism ?? t.historic ?? 'poi', t.name]);
  }
}
// Farolas generadas donde OSM no tiene: a lo largo de calles con coches, alternando lados.
{
  const CELL = 20;
  const occ = new Set<string>();
  const k = (p: P) => `${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`;
  for (const p of pts.lamp) occ.add(k(p));
  const treeOcc = new Set<string>();
  for (const p of pts.tree) treeOcc.add(`${Math.floor(p[0] / 12)},${Math.floor(p[1] / 12)}`);
  for (const r of roads) {
    if (r.br === -1 || r.kind > RoadKind.Pedestrian || r.kind === RoadKind.Service) continue;
    const spacing = r.kind <= RoadKind.Secondary ? 26 : 22;
    let acc = spacing * 0.5, side = 1;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const a = r.pts[i], b = r.pts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      const nxv = -dz / len, nzv = dx / len;
      while (acc < len) {
        const t = acc / len;
        const off = r.w / 2 + (r.kind >= RoadKind.Living ? 0.2 : 0.7);
        const p: P = [a[0] + dx * t + nxv * off * side, a[1] + dz * t + nzv * off * side];
        if (inBounds(p) && !occ.has(k(p))) { pts.lamp.push(p); occ.add(k(p)); }
        // árboles de alineación (plátanos) en calles anchas
        if (r.kind <= RoadKind.Tertiary && r.w >= 7) {
          for (const s of [-1, 1]) {
            for (const f of [0.25, 0.75]) {
              const tt = Math.min(1, (acc + spacing * (f - 0.5)) / len);
              const q: P = [a[0] + dx * tt + nxv * (r.w / 2 + 1.6) * s, a[1] + dz * tt + nzv * (r.w / 2 + 1.6) * s];
              const tk = `${Math.floor(q[0] / 12)},${Math.floor(q[1] / 12)}`;
              if (inBounds(q) && !treeOcc.has(tk)) { pts.tree.push(q); treeOcc.add(tk); }
            }
          }
        }
        acc += spacing; side = -side;
      }
      acc -= len;
    }
  }
}
// Quitar árboles y farolas que caen dentro de edificios o en el mar.
{
  const CELL = 20;
  const grid = new Map<string, Bld[]>();
  for (const b of buildings) {
    if (b.m > 0.5) continue;
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const [x, z] of b.outer) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
    for (let gx = Math.floor(minX / CELL); gx <= Math.floor(maxX / CELL); gx++)
      for (let gz = Math.floor(minZ / CELL); gz <= Math.floor(maxZ / CELL); gz++) {
        const kk = `${gx},${gz}`;
        let l = grid.get(kk);
        if (!l) grid.set(kk, (l = []));
        l.push(b);
      }
  }
  const blocked = (p: P) => {
    const i = Math.round((p[0] - bounds.minX) / GRID_RES), j = Math.round((p[1] - bounds.minZ) / GRID_RES);
    if (i < 0 || j < 0 || i >= nx || j >= nz || mask[j * nx + i] === 0) return true;
    for (const b of grid.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`) ?? []) if (pointInRing(p, b.outer)) return true;
    return false;
  };
  for (const key of Object.keys(pts)) pts[key] = pts[key].filter((p) => !blocked(p));
}
console.log(Object.entries(pts).map(([k, v]) => `${k}:${v.length}`).join(' '), 'pois', pois.length);

// ---------------------------------------------------------------- reparto en chunks
const chunks = new Map<string, ChunkData>();
const ck = (p: P) => [Math.floor(p[0] / CHUNK_SIZE), Math.floor(p[1] / CHUNK_SIZE)] as const;
const getChunk = (cx: number, cz: number) => {
  const k = `${cx},${cz}`;
  let c = chunks.get(k);
  if (!c) { c = { v: 1, cx, cz, b: [], r: [], a: [], x: [], q: [], pt: {}, poi: [], names: [] }; chunks.set(k, c); }
  return c;
};
const enc = (p: P, cx: number, cz: number) => [Math.round((p[0] - cx * CHUNK_SIZE) * DM), Math.round((p[1] - cz * CHUNK_SIZE) * DM)];
const encRing = (r: P[], cx: number, cz: number) => r.flatMap((p) => enc(p, cx, cz));
const nameIdx = (c: ChunkData, n: string) => { if (!n) return -1; let i = c.names.indexOf(n); if (i < 0) { i = c.names.length; c.names.push(n); } return i; };

for (const b of buildings) {
  const [cx, cz] = ck(b.cen);
  const c = getChunk(cx, cz);
  const cb: ChunkBuilding = {
    s: b.s, h: Math.round(b.h * DM), m: Math.round(b.m * DM), c: b.c,
    r: [encRing(b.outer, cx, cz), ...b.inners.map((r) => encRing(r, cx, cz))],
    p: b.party.map((x) => (x ? '1' : '0')).join(''), id: b.id % 2147483647, f: b.f,
  };
  c.b.push(cb);
}
// calles: partir en los bordes de chunk
for (const r of roads) {
  let cur: P[] = [r.pts[0]];
  let [ccx, ccz] = ck(r.pts[0]);
  const flush = () => {
    if (cur.length < 2) return;
    const c = getChunk(ccx, ccz);
    const cr: ChunkRoad = { k: r.kind, w: Math.round(r.w * DM), o: r.oneway, n: nameIdx(c, r.name), l: r.layer, b: r.br, p: encRing(cur, ccx, ccz), ln: r.lanes };
    c.r.push(cr);
  };
  for (let i = 0; i + 1 < r.pts.length; i++) {
    const a = r.pts[i], b = r.pts[i + 1];
    // cortes con la rejilla de chunks
    const ts: number[] = [];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    for (const [d, s, e] of [[dx, a[0], b[0]], [dz, a[1], b[1]]] as const) {
      if (Math.abs(d) < 1e-9) continue;
      const lo = Math.min(s, e), hi = Math.max(s, e);
      for (let g = Math.ceil(lo / CHUNK_SIZE) * CHUNK_SIZE; g < hi; g += CHUNK_SIZE) ts.push((g - s) / d);
    }
    ts.sort((x, y) => x - y);
    for (const t of ts) {
      const p: P = [a[0] + dx * t, a[1] + dz * t];
      cur.push(p);
      flush();
      const mid: P = [a[0] + dx * Math.min(1, t + 1e-6), a[1] + dz * Math.min(1, t + 1e-6)];
      [ccx, ccz] = ck(mid);
      cur = [p];
    }
    cur.push(b);
  }
  flush();
}
for (const [p, rad] of crossings) { const [cx, cz] = ck(p); getChunk(cx, cz).x.push(...enc(p, cx, cz), Math.round(rad * DM)); }
for (const cw of crossingWays) {
  const [cx, cz] = ck(cw[0]);
  const c = getChunk(cx, cz);
  (c.pt.zebra ??= []).push(...enc(cw[0], cx, cz), ...enc(cw[cw.length - 1], cx, cz));
}
for (const a of areas) {
  const [cx, cz] = ck(centroid(a.outer));
  getChunk(cx, cz).a.push({ k: a.kind, r: [encRing(a.outer, cx, cz), ...a.inners.map((r) => encRing(r, cx, cz))] });
}
for (const w of quayWalls) {
  // trocear muros largos por chunk de su punto medio de cada tramo
  for (let i = 0; i + 1 < w.length; i++) {
    const m: P = [(w[i][0] + w[i + 1][0]) / 2, (w[i][1] + w[i + 1][1]) / 2];
    if (!inBounds(m, 5)) continue;
    const [cx, cz] = ck(m);
    getChunk(cx, cz).q.push([...enc(w[i], cx, cz), ...enc(w[i + 1], cx, cz)]);
  }
}
for (const [kind, list] of Object.entries(pts)) for (const p of list) {
  const [cx, cz] = ck(p);
  (getChunk(cx, cz).pt[kind] ??= []).push(...enc(p, cx, cz));
}
for (const [p, kind, name] of pois) { const [cx, cz] = ck(p); const e = enc(p, cx, cz); getChunk(cx, cz).poi.push([e[0], e[1], kind, name]); }

// asegurar chunks de terreno en toda la zona (aunque estén vacíos: mar)
for (let cx = Math.floor(bounds.minX / CHUNK_SIZE); cx <= Math.floor(bounds.maxX / CHUNK_SIZE); cx++)
  for (let cz = Math.floor(bounds.minZ / CHUNK_SIZE); cz <= Math.floor(bounds.maxZ / CHUNK_SIZE); cz++) getChunk(cx, cz);

// ---------------------------------------------------------------- escribir
// vaciar la carpeta sin borrarla (el servidor de desarrollo la está vigilando)
mkdirSync(ZONE.out, { recursive: true });
for (const f of readdirSync(ZONE.out)) rmSync(join(ZONE.out, f), { force: true });
let total = 0;
for (const c of chunks.values()) {
  const s = JSON.stringify(c);
  total += s.length;
  writeFileSync(join(ZONE.out, `chunk_${c.cx}_${c.cz}.json`), s);
}
const gridBuf = Buffer.alloc(nx * nz * 2);
for (let i = 0; i < nx * nz; i++) { gridBuf.writeInt8(heights[i], i); gridBuf.writeUInt8(mask[i], nx * nz + i); }
writeFileSync(join(ZONE.out, 'grid.bin'), gridBuf);

// minimapa: calles simplificadas de toda la zona en metros absolutos
// red de calles de toda la zona (minimapa, tráfico y peatones), en metros absolutos
const r1 = (v: number) => Math.round(v * 10) / 10;
const mini = roads.filter((r) => r.br !== -1 && r.kind <= RoadKind.Cycleway).map((r) => ({
  k: r.kind, w: r1(r.w), o: r.oneway, ln: r.lanes, n: r.name, p: r.pts.flatMap((p) => [r1(p[0]), r1(p[1])]),
}));
const signals = pts.signal.flatMap((p) => [r1(p[0]), r1(p[1])]);
writeFileSync(join(ZONE.out, 'minimap.json'), JSON.stringify({ roads: mini, signals }));

const spawnP = project(ZONE.spawn.lat, ZONE.spawn.lon);
const manifest: ZoneManifest = {
  zone: ZONE.id, name: ZONE.name, chunks: [...chunks.keys()],
  grid: { x0: bounds.minX, z0: bounds.minZ, nx, nz, res: GRID_RES, file: 'grid.bin' },
  bounds, spawn: { x: spawnP[0], z: spawnP[1], heading: 0 }, minimap: 'minimap.json',
};
writeFileSync(join(ZONE.out, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`chunks ${chunks.size}, ${(total / 1e6).toFixed(1)} MB JSON, rejilla ${nx}x${nz}`);
