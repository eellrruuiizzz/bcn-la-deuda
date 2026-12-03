// Grafo de calles construido con los datos reales: nodos en cruces y extremos, aristas entre ellos.
// Lo usan el tráfico (carriles por la derecha, sentidos únicos reales) y los peatones.
import { RoadKind } from './constants';

export interface GEdge {
  id: number;
  a: number; b: number; // nodos
  pts: number[]; // polilínea x,z (m) de a hacia b
  len: number;
  w: number; lanes: number; oneway: boolean; kind: number; name: string;
}

export interface GNode { id: number; x: number; z: number; edges: number[]; light: number }

/** Recorrido dirigido por una arista (forward = de a a b). */
export interface Lane { edge: GEdge; forward: boolean }

export class RoadGraph {
  nodes: GNode[] = [];
  edges: GEdge[] = [];
  private grid = new Map<string, number[]>(); // celdas de 50 m -> aristas

  constructor(roads: { k: number; w: number; o: number; ln: number; n: string; p: number[] }[], filter: (k: number) => boolean, ignoreOneway = false) {
    const key = (x: number, z: number) => `${Math.round(x * 2)},${Math.round(z * 2)}`;
    const use = new Map<string, number>();
    const sel = roads.filter((r) => filter(r.k) && r.p.length >= 4);
    for (const r of sel) {
      const n = r.p.length / 2;
      for (let i = 0; i < n; i++) {
        const k = key(r.p[i * 2], r.p[i * 2 + 1]);
        use.set(k, (use.get(k) ?? 0) + (i === 0 || i === n - 1 ? 1 : 2));
      }
    }
    const nodeOf = new Map<string, number>();
    const getNode = (x: number, z: number) => {
      const k = key(x, z);
      let id = nodeOf.get(k);
      if (id === undefined) { id = this.nodes.length; this.nodes.push({ id, x, z, edges: [], light: -1 }); nodeOf.set(k, id); }
      return id;
    };
    for (const r of sel) {
      const n = r.p.length / 2;
      let start = 0;
      for (let i = 1; i < n; i++) {
        const k = key(r.p[i * 2], r.p[i * 2 + 1]);
        const isNode = i === n - 1 || (use.get(k) ?? 0) >= 3;
        if (!isNode) continue;
        const pts = r.p.slice(start * 2, i * 2 + 2);
        let len = 0;
        for (let j = 2; j < pts.length; j += 2) len += Math.hypot(pts[j] - pts[j - 2], pts[j + 1] - pts[j - 1]);
        if (len > 0.5) {
          const a = getNode(pts[0], pts[1]), b = getNode(pts[pts.length - 2], pts[pts.length - 1]);
          const e: GEdge = { id: this.edges.length, a, b, pts, len, w: r.w, lanes: Math.max(1, r.ln), oneway: !ignoreOneway && !!r.o, kind: r.k, name: r.n };
          this.edges.push(e);
          this.nodes[a].edges.push(e.id);
          this.nodes[b].edges.push(e.id);
          for (let j = 0; j < pts.length; j += 2) {
            const gk = `${Math.floor(pts[j] / 50)},${Math.floor(pts[j + 1] / 50)}`;
            let l = this.grid.get(gk);
            if (!l) this.grid.set(gk, (l = []));
            if (l[l.length - 1] !== e.id) l.push(e.id);
          }
        }
        start = i;
      }
    }
  }

  /** Aristas cerca de un punto. */
  near(x: number, z: number, r: number): GEdge[] {
    const out = new Set<number>();
    for (let gx = Math.floor((x - r) / 50); gx <= Math.floor((x + r) / 50); gx++)
      for (let gz = Math.floor((z - r) / 50); gz <= Math.floor((z + r) / 50); gz++)
        for (const id of this.grid.get(`${gx},${gz}`) ?? []) out.add(id);
    return [...out].map((i) => this.edges[i]);
  }

  /** Carriles de salida de un nodo (respetando sentidos únicos). */
  outgoing(node: number, from?: GEdge): Lane[] {
    const res: Lane[] = [];
    for (const id of this.nodes[node].edges) {
      const e = this.edges[id];
      if (e.a === node) res.push({ edge: e, forward: true });
      if (e.b === node && !e.oneway) res.push({ edge: e, forward: false });
    }
    const noBack = res.filter((l) => l.edge !== from);
    return noBack.length ? noBack : res;
  }

  static isCarRoad(k: number) { return k <= RoadKind.Service; }
  static isWalkable(k: number) { return k >= RoadKind.Residential && k <= RoadKind.Footway || k <= RoadKind.Tertiary; }
}

/** Punto y dirección a una distancia s a lo largo de una polilínea, con desplazamiento lateral (+ = derecha). */
export function samplePolyline(pts: number[], s: number, offset: number, out: { x: number; z: number; dx: number; dz: number }) {
  let acc = 0;
  for (let j = 2; j < pts.length; j += 2) {
    const ax = pts[j - 2], az = pts[j - 1], bx = pts[j], bz = pts[j + 1];
    const l = Math.hypot(bx - ax, bz - az);
    if (acc + l >= s || j === pts.length - 2) {
      const t = l > 0 ? Math.min(1, Math.max(0, (s - acc) / l)) : 0;
      const dx = l > 0 ? (bx - ax) / l : 1, dz = l > 0 ? (bz - az) / l : 0;
      // derecha en coordenadas del juego (x este, z sur) = (-dz, dx)
      out.x = ax + (bx - ax) * t - dz * offset;
      out.z = az + (bz - az) * t + dx * offset;
      out.dx = dx; out.dz = dz;
      return out;
    }
    acc += l;
  }
  out.x = pts[0]; out.z = pts[1]; out.dx = 1; out.dz = 0;
  return out;
}

/** Polilínea de un carril en su sentido de circulación. */
export function lanePts(l: Lane): number[] {
  if (l.forward) return l.edge.pts;
  const p = l.edge.pts, r: number[] = [];
  for (let i = p.length - 2; i >= 0; i -= 2) r.push(p[i], p[i + 1]);
  return r;
}
