// Estado atmosférico compartido por todos los materiales: sol, colores del cielo y niebla con calima.
// Se parchea la niebla de Three.js para que sea por altura y se tiña con el sol (calima de Barcelona).
import * as THREE from 'three';

export const atmo = {
  uSunDir: { value: new THREE.Vector3(0, 1, 0) }, // hacia el sol
  uSunColor: { value: new THREE.Color(1, 1, 1) },
  uZenith: { value: new THREE.Color() },
  uHorizon: { value: new THREE.Color() },
  uSunGlow: { value: new THREE.Color() },
  uNight: { value: 0 },
  uTime: { value: 0 },
  uFogHeight: { value: 0.006 },
  uWet: { value: 0 },
  uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
  uCloudCover: { value: 0.22 },
};

/** GLSL: color del cielo en una dirección (lo usan cielo, agua y niebla). */
export const SKY_GLSL = /* glsl */ `
uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uSunGlow;
uniform float uNight; uniform float uTime; uniform vec3 uMoonDir; uniform float uCloudCover;
vec3 skyColor(vec3 d, bool withSun) {
  float h = max(d.y, 0.0);
  vec3 col = mix(uHorizon, uZenith, pow(h, 0.45));
  float sd = max(dot(d, uSunDir), 0.0);
  float low = 1.0 - smoothstep(0.0, 0.35, uSunDir.y);
  // halo de Mie alrededor del sol y resplandor del atardecer en el horizonte
  col += uSunGlow * (pow(sd, 6.0) * (0.35 + 0.9 * low) * (1.0 - 0.6 * h) + pow(sd, 48.0) * 0.6);
  col += uSunGlow * low * 0.25 * pow(1.0 - h, 6.0) * (0.4 + 0.6 * sd);
  // contaminación lumínica de la ciudad de noche
  col += vec3(0.20, 0.10, 0.05) * uNight * pow(1.0 - h, 10.0) * 0.6;
  if (withSun) {
    float disc = smoothstep(0.99955, 0.99975, sd);
    col += uSunColor * disc * 22.0 * (1.0 - uNight);
    float md = max(dot(d, uMoonDir), 0.0);
    col += vec3(0.9, 0.92, 1.0) * smoothstep(0.99965, 0.9998, md) * 2.5 * uNight;
    col += vec3(0.5, 0.6, 0.9) * pow(md, 200.0) * 0.12 * uNight;
  }
  if (d.y < 0.0) col = mix(col, uHorizon * 0.6, smoothstep(0.0, -0.2, d.y));
  return col;
}
`;

const FOG_PARS_VERT = /* glsl */ `
#ifdef USE_FOG
  varying vec3 vFogWorld;
#endif
`;
const FOG_VERT = /* glsl */ `
#ifdef USE_FOG
  vec4 fogWP = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    fogWP = batchingMatrix * fogWP;
  #endif
  #ifdef USE_INSTANCING
    fogWP = instanceMatrix * fogWP;
  #endif
  vFogWorld = (modelMatrix * fogWP).xyz;
#endif
`;
export const FOG_PARS_FRAG = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  uniform float fogDensity;
  varying vec3 vFogWorld;
  uniform vec3 uSunDirF; uniform vec3 uSunGlowF; uniform float uFogHeight;
  vec3 applyFog(vec3 col, vec3 wp) {
    vec3 v = wp - cameraPosition; float d = length(v); vec3 dir = v / max(d, 1e-3);
    float hAvg = max(0.5 * (wp.y + cameraPosition.y), 0.0);
    float ff = 1.0 - exp(-d * fogDensity * exp(-hAvg * uFogHeight));
    vec3 fc = mix(fogColor, uSunGlowF * 1.3 + fogColor * 0.4, pow(max(dot(dir, uSunDirF), 0.0), 6.0));
    return mix(col, fc, clamp(ff, 0.0, 1.0));
  }
#endif
`;
const FOG_FRAG = /* glsl */ `
#ifdef USE_FOG
  gl_FragColor.rgb = applyFog(gl_FragColor.rgb, vFogWorld);
#endif
`;

export function installAtmosphere() {
  THREE.ShaderChunk.fog_pars_vertex = FOG_PARS_VERT;
  THREE.ShaderChunk.fog_vertex = FOG_VERT;
  THREE.ShaderChunk.fog_pars_fragment = FOG_PARS_FRAG;
  THREE.ShaderChunk.fog_fragment = FOG_FRAG;
  THREE.Material.prototype.onBeforeCompile = function (shader) { patchShader(shader); };
}

/** Añade los uniforms atmosféricos a un shader (llamar desde onBeforeCompile propios). */
export function patchShader(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.uniforms.uSunDirF = atmo.uSunDir;
  shader.uniforms.uSunGlowF = atmo.uSunGlow;
  shader.uniforms.uFogHeight = atmo.uFogHeight;
}

// ------------------------------------------------------------------ paleta según la altura del sol
const C = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
interface Key { e: number; zen: THREE.Color; hor: THREE.Color; glow: THREE.Color; sun: THREE.Color; sunI: number; fog: THREE.Color; amb: number; exposure: number }
// e = elevación del sol en grados
const KEYS: Key[] = [
  { e: -18, zen: C(0.004, 0.006, 0.016), hor: C(0.02, 0.025, 0.045), glow: C(0, 0, 0), sun: C(0, 0, 0), sunI: 0, fog: C(0.025, 0.03, 0.05), amb: 0.18, exposure: 1.9 },
  { e: -8, zen: C(0.012, 0.02, 0.06), hor: C(0.08, 0.07, 0.12), glow: C(0.12, 0.05, 0.06), sun: C(0, 0, 0), sunI: 0, fog: C(0.06, 0.06, 0.1), amb: 0.25, exposure: 1.6 },
  { e: -2, zen: C(0.05, 0.08, 0.2), hor: C(0.5, 0.28, 0.25), glow: C(0.9, 0.35, 0.15), sun: C(1, 0.3, 0.1), sunI: 0, fog: C(0.32, 0.24, 0.26), amb: 0.45, exposure: 1.2 },
  { e: 2, zen: C(0.07, 0.14, 0.36), hor: C(0.78, 0.36, 0.17), glow: C(1.0, 0.38, 0.12), sun: C(1, 0.45, 0.16), sunI: 2.2, fog: C(0.6, 0.45, 0.4), amb: 0.6, exposure: 1.0 },
  { e: 8, zen: C(0.12, 0.25, 0.56), hor: C(0.82, 0.6, 0.42), glow: C(0.95, 0.52, 0.22), sun: C(1, 0.66, 0.36), sunI: 3.4, fog: C(0.72, 0.66, 0.6), amb: 0.75, exposure: 0.95 },
  { e: 20, zen: C(0.17, 0.35, 0.7), hor: C(0.78, 0.82, 0.88), glow: C(0.7, 0.6, 0.45), sun: C(1, 0.88, 0.72), sunI: 4.2, fog: C(0.74, 0.79, 0.86), amb: 0.9, exposure: 0.9 },
  { e: 50, zen: C(0.12, 0.3, 0.68), hor: C(0.68, 0.78, 0.9), glow: C(0.45, 0.42, 0.38), sun: C(1, 0.96, 0.9), sunI: 4.8, fog: C(0.68, 0.76, 0.86), amb: 1, exposure: 0.85 },
];

export interface LightState { sunColor: THREE.Color; sunIntensity: number; fog: THREE.Color; ambient: number; exposure: number; night: number }
const tmp: LightState = { sunColor: new THREE.Color(), sunIntensity: 0, fog: new THREE.Color(), ambient: 0, exposure: 1, night: 0 };

export function computeLight(elevDeg: number): LightState {
  let i = 0;
  while (i < KEYS.length - 2 && elevDeg > KEYS[i + 1].e) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = THREE.MathUtils.clamp((elevDeg - a.e) / (b.e - a.e), 0, 1);
  atmo.uZenith.value.copy(a.zen).lerp(b.zen, t);
  atmo.uHorizon.value.copy(a.hor).lerp(b.hor, t);
  atmo.uSunGlow.value.copy(a.glow).lerp(b.glow, t);
  tmp.sunColor.copy(a.sun).lerp(b.sun, t);
  atmo.uSunColor.value.copy(tmp.sunColor);
  tmp.sunIntensity = THREE.MathUtils.lerp(a.sunI, b.sunI, t);
  tmp.fog.copy(a.fog).lerp(b.fog, t);
  tmp.ambient = THREE.MathUtils.lerp(a.amb, b.amb, t);
  tmp.exposure = THREE.MathUtils.lerp(a.exposure, b.exposure, t);
  tmp.night = THREE.MathUtils.clamp((2 - elevDeg) / 10, 0, 1);
  atmo.uNight.value = tmp.night;
  return tmp;
}
