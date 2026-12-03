// Constantes del mundo compartidas por el juego y las herramientas de datos.
//
// Sistema de coordenadas: UTM 31N (ETRS89, EPSG:25831), en metros, escala 1:1.
// En el juego:  x = este − ORIGIN_E,   z = −(norte − ORIGIN_N),   y = altura sobre el nivel del mar.
// El origen es fijo para siempre: cada zona nueva aparece en su sitio real.

export const ORIGIN_E = 430000;
export const ORIGIN_N = 4580000;

/** Lado de un chunk de ciudad, en metros. */
export const CHUNK_SIZE = 200;

/** Altura de la ciudad (aceras) sobre el nivel del mar en la Zona 1. */
export const LAND_Y = 2.0;

/** Resolución de la rejilla de terreno/profundidad, en metros. */
export const GRID_RES = 4;

/** Las coordenadas de los chunks se guardan en decímetros enteros relativos a la esquina del chunk. */
export const DM = 10;

export enum Style {
  Eixample = 0,
  Raval = 1,
  Gotic = 2,
  Born = 3,
  Barceloneta = 4,
  Modern = 5,
  PobleSec = 6,
  Church = 7,
  Industrial = 8,
}

export enum RoadKind {
  Motorway = 0, // trunk / primary grandes
  Primary = 1,
  Secondary = 2,
  Tertiary = 3,
  Residential = 4,
  Service = 5,
  Living = 6, // living_street: plataforma única
  Pedestrian = 7, // calles peatonales empedradas
  Footway = 8,
  Cycleway = 9,
  Steps = 10,
  Path = 11,
}

export enum AreaKind {
  Grass = 0,
  Plaza = 1,
  Sand = 2,
  Water = 3,
  Parking = 4,
  Pitch = 5,
  Pier = 6,
  Asphalt = 7,
}

export interface ChunkBuilding {
  /** estilo (Style) */ s: number;
  /** altura total en dm */ h: number;
  /** altura mínima (base) en dm */ m: number;
  /** color de fachada RGB empaquetado, 0 = el del estilo */ c: number;
  /** anillos: [exterior, ...interiores], coords dm relativas al chunk [x,z,x,z...] (exterior en sentido antihorario visto desde arriba) */ r: number[][];
  /** paredes medianeras del anillo exterior: '1' = arista pegada a otro edificio */ p: string;
  /** id de OSM (semilla determinista) */ id: number;
  /** plantas */ f: number;
}

export interface ChunkRoad {
  k: number; // RoadKind
  w: number; // ancho total en dm
  o: number; // 1 = sentido único
  n: number; // índice del nombre en names (-1 sin nombre)
  l: number; // layer
  b: number; // 1 puente, -1 túnel
  p: number[]; // polilínea en dm
  ln: number; // carriles
}

export interface ChunkArea {
  k: number; // AreaKind
  r: number[][];
}

export interface ChunkData {
  v: number;
  cx: number;
  cz: number;
  b: ChunkBuilding[];
  r: ChunkRoad[];
  a: ChunkArea[];
  /** cruces: [x, z, radio] en dm */
  x: number[];
  /** muros de muelle sobre la costa (polilíneas dm) */
  q: number[][];
  /** puntos por tipo: tree, palm, lamp, signal, bench, bin, metro, shop, bar... [x,z,...] en dm */
  pt: Record<string, number[]>;
  /** etiquetas de puntos con nombre (tiendas, bares, POI): [x,z,tipo,nombre] */
  poi: [number, number, string, string][];
  names: string[];
}

export interface ZoneManifest {
  zone: number;
  name: string;
  /** chunks existentes "cx,cz" */
  chunks: string[];
  /** rejilla de terreno */
  grid: { x0: number; z0: number; nx: number; nz: number; res: number; file: string };
  bounds: { minX: number; minZ: number; maxX: number; maxZ: number };
  spawn: { x: number; z: number; heading: number };
  minimap: string;
}

export const chunkKey = (cx: number, cz: number) => `${cx},${cz}`;
