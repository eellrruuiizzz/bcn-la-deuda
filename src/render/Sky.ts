// Cielo procedural: degradado atmosférico, sol con halo, nubes en capas que se mueven, estrellas y luna.
import * as THREE from 'three';
import { atmo, SKY_GLSL } from './atmosphere';

const NOISE_GLSL = /* glsl */ `
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;
export { NOISE_GLSL };

export class Sky {
  readonly mesh: THREE.Mesh;
  readonly envScene = new THREE.Scene();
  private material: THREE.ShaderMaterial;

  constructor() {
    this.material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { ...atmo, uClouds: { value: 1 } },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = p.xyww; // siempre al fondo
        }`,
      fragmentShader: /* glsl */ `
        ${SKY_GLSL}
        ${NOISE_GLSL}
        uniform float uClouds;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          vec3 col = skyColor(d, true);
          // estrellas
          if (uNight > 0.0 && d.y > 0.0) {
            vec2 sp = vec2(atan(d.z, d.x) * 160.0, asin(d.y) * 160.0);
            vec2 cell = floor(sp);
            float rs = hash12(cell);
            float s = step(0.985, rs) * smoothstep(0.32, 0.0, length(fract(sp) - 0.5));
            col += vec3(s) * (rs - 0.985) * 60.0 * uNight * smoothstep(0.05, 0.35, d.y) * (0.7 + 0.3 * sin(uTime * 3.0 + cell.x));
          }
          // nubes: capa a 2 km proyectada sobre la cúpula
          if (uClouds > 0.5 && d.y > 0.01) {
            vec2 uv = d.xz / (d.y + 0.08) * 1.2 + vec2(uTime * 0.004, uTime * 0.0015);
            float n = fbm(uv * 1.3);
            float n2 = fbm(uv * 4.0 + 3.0);
            float cov = smoothstep(1.0 - uCloudCover - 0.15, 1.0 - uCloudCover + 0.35, n * 0.75 + n2 * 0.35);
            float sd = max(dot(d, uSunDir), 0.0);
            vec3 lit = mix(uHorizon * 1.1, vec3(1.0), 0.45 * (1.0 - uNight)) * (0.55 + 0.45 * uSunColor);
            lit += uSunGlow * pow(sd, 3.0) * 1.2;
            vec3 shade = mix(uZenith, uHorizon, 0.5) * 0.6;
            vec3 cc = mix(shade, lit, smoothstep(0.2, 0.9, n2 + 0.3));
            cc = mix(cc, vec3(0.03, 0.035, 0.05) + vec3(0.12, 0.07, 0.04) * 0.6, uNight * 0.85);
            col = mix(col, cc, cov * smoothstep(0.01, 0.12, d.y) * 0.92);
          }
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    // copia para generar el mapa de entorno (reflejos en coches, cristales, agua)
    const envMat = this.material.clone();
    envMat.uniforms = { ...atmo, uClouds: { value: 0 } };
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), envMat));
    // suelo aproximado en el entorno para que los reflejos de abajo no sean cielo
    const ground = new THREE.Mesh(new THREE.CircleGeometry(90, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2a2724 }));
    ground.position.y = -3;
    this.envScene.add(ground);
    (ground.material as THREE.MeshBasicMaterial).color.setScalar(0.08);
    this.groundMat = ground.material as THREE.MeshBasicMaterial;
  }
  private groundMat: THREE.MeshBasicMaterial;

  update(cameraPos: THREE.Vector3, light: number) {
    this.mesh.position.copy(cameraPos);
    this.groundMat.color.setRGB(0.22 * light, 0.18 * light, 0.14 * light);
  }
}
