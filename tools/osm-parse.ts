// Lector mínimo de XML de OpenStreetMap (API 0.6). Junta varias teselas sin duplicados.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export type Tags = Record<string, string>;
export interface ONode { id: number; lat: number; lon: number; tags?: Tags }
export interface OWay { id: number; nodes: number[]; tags: Tags }
export interface OMember { type: 'node' | 'way' | 'relation'; ref: number; role: string }
export interface ORel { id: number; members: OMember[]; tags: Tags }

export interface OsmData {
  nodes: Map<number, ONode>;
  ways: Map<number, OWay>;
  rels: Map<number, ORel>;
}

const attr = (s: string, name: string): string | undefined => {
  const m = s.match(new RegExp(`\\s${name}="([^"]*)"`));
  return m ? m[1] : undefined;
};

const unescape = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

function parseTags(body: string): Tags {
  const tags: Tags = {};
  const re = /<tag k="([^"]*)" v="([^"]*)"\/>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body))) tags[unescape(m[1])] = unescape(m[2]);
  return tags;
}

export function parseOsmDir(dir: string): OsmData {
  const data: OsmData = { nodes: new Map(), ways: new Map(), rels: new Map() };
  const files = readdirSync(dir).filter((f) => f.endsWith('.osm'));
  for (const f of files) parseOsmXml(readFileSync(join(dir, f), 'utf8'), data);
  return data;
}

export function parseOsmXml(xml: string, data: OsmData) {
  // Nodos (autocerrados o con etiquetas)
  const nodeRe = /<node\b([^>]*?)(\/>|>([\s\S]*?)<\/node>)/g;
  let m: RegExpExecArray | null;
  while ((m = nodeRe.exec(xml))) {
    const a = m[1];
    const id = Number(attr(a, 'id'));
    if (data.nodes.has(id)) continue;
    const n: ONode = { id, lat: Number(attr(a, 'lat')), lon: Number(attr(a, 'lon')) };
    if (m[3]) {
      const t = parseTags(m[3]);
      if (Object.keys(t).length) n.tags = t;
    }
    data.nodes.set(id, n);
  }
  const wayRe = /<way\b([^>]*?)>([\s\S]*?)<\/way>/g;
  while ((m = wayRe.exec(xml))) {
    const id = Number(attr(m[1], 'id'));
    if (data.ways.has(id)) continue;
    const nodes: number[] = [];
    const ndRe = /<nd ref="(\d+)"\/>/g;
    let n: RegExpExecArray | null;
    while ((n = ndRe.exec(m[2]))) nodes.push(Number(n[1]));
    data.ways.set(id, { id, nodes, tags: parseTags(m[2]) });
  }
  const relRe = /<relation\b([^>]*?)>([\s\S]*?)<\/relation>/g;
  while ((m = relRe.exec(xml))) {
    const id = Number(attr(m[1], 'id'));
    if (data.rels.has(id)) continue;
    const members: OMember[] = [];
    const memRe = /<member type="(node|way|relation)" ref="(\d+)" role="([^"]*)"\/>/g;
    let n: RegExpExecArray | null;
    while ((n = memRe.exec(m[2]))) members.push({ type: n[1] as OMember['type'], ref: Number(n[2]), role: n[3] });
    data.rels.set(id, { id, members, tags: parseTags(m[2]) });
  }
}
