// Presets gráficos y detección automática del ordenador (GDD: "Requisito número 1").
export type PresetName = 'bajo' | 'medio' | 'alto' | 'ultra';

export interface Preset {
  name: PresetName;
  pixelRatio: number; // tope de devicePixelRatio
  renderScale: number; // escala de resolución interna
  shadowMapSize: number;
  shadowRange: number; // metros alrededor de la cámara con sombras
  chunkRadius: number; // metros de ciudad cargada
  detailRadius: number; // metros con balcones/mobiliario
  bloom: boolean;
  ssao: boolean;
  antialias: 'smaa' | 'none';
  treeCards: number; // tarjetas de hojas por árbol
  waterDetail: number; // capas de olas
  fogDensity: number;
  roadRadius: number; // metros con calles detalladas (asfalto, marcas, bordillos)
  propShadows: boolean; // balcones, farolas y mobiliario proyectan sombra
  adaptive: boolean; // resolución dinámica para mantener 60 FPS
}

export const PRESETS: Record<PresetName, Preset> = {
  bajo: { name: 'bajo', pixelRatio: 1, renderScale: 0.75, shadowMapSize: 1024, shadowRange: 60, chunkRadius: 650, detailRadius: 90, bloom: false, ssao: false, antialias: 'none', treeCards: 6, waterDetail: 2, fogDensity: 1.25, roadRadius: 260, propShadows: false, adaptive: true },
  medio: { name: 'medio', pixelRatio: 1, renderScale: 1, shadowMapSize: 2048, shadowRange: 110, chunkRadius: 750, detailRadius: 150, bloom: true, ssao: false, antialias: 'smaa', treeCards: 10, waterDetail: 3, fogDensity: 1, roadRadius: 380, propShadows: false, adaptive: true },
  alto: { name: 'alto', pixelRatio: 1.5, renderScale: 1, shadowMapSize: 4096, shadowRange: 170, chunkRadius: 1300, detailRadius: 230, bloom: true, ssao: true, antialias: 'smaa', treeCards: 14, waterDetail: 4, fogDensity: 0.85, roadRadius: 600, propShadows: true, adaptive: true },
  ultra: { name: 'ultra', pixelRatio: 2, renderScale: 1, shadowMapSize: 4096, shadowRange: 240, chunkRadius: 1800, detailRadius: 320, bloom: true, ssao: true, antialias: 'smaa', treeCards: 18, waterDetail: 4, fogDensity: 0.7, roadRadius: 900, propShadows: true, adaptive: false },
};

export function gpuName(gl: WebGL2RenderingContext): string {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
}

export function detectPreset(gl: WebGL2RenderingContext): PresetName {
  const g = gpuName(gl).toLowerCase();
  if (/swiftshader|llvmpipe|software|microsoft basic/.test(g)) return 'bajo';
  if (/rtx|radeon rx|rx \d{4}|geforce gtx 1[06-9]|apple m[2-9]|apple m1 (pro|max)/.test(g)) return 'alto';
  if (/rtx (40|50)\d0|rx 7[89]00/.test(g)) return 'ultra';
  return 'medio'; // Intel/AMD integradas: Medio por defecto (GDD)
}

const KEY = 'bcn.preset';
export function loadPreset(gl: WebGL2RenderingContext): Preset {
  const url = new URLSearchParams(location.search).get('preset') as PresetName | null;
  const saved = localStorage.getItem(KEY) as PresetName | null;
  const name = (url && PRESETS[url] ? url : saved && PRESETS[saved] ? saved : detectPreset(gl));
  return { ...PRESETS[name] };
}
export const savePreset = (n: PresetName) => localStorage.setItem(KEY, n);
