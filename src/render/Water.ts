// Mar: oleaje Gerstner en varias capas, color según la profundidad real, espuma en la orilla,
// reflejo del cielo y destello del sol. La malla sigue a la cámara.
import * as THREE from 'three';
import { atmo, SKY_GLSL, FOG_PARS_FRAG } from './atmosphere';
import { NOISE_GLSL } from './Sky';

/** Mapa de normales tileable generado con sumas de ondas de frecuencia entera. */
function makeWaveNormalMap(size = 256): THREE.DataTexture {
  const h = new Float32Array(size * size);
  const waves: [number, number, number, number][] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 48; i++) {
    const kx = Math.round((rnd() - 0.5) * 24), ky = Math.round((rnd() - 0.5) * 24);
    if (!kx && !ky) continue;
    waves.push([kx, ky, 1 / Math.hypot(kx, ky) ** 1.3, rnd() * 6.283]);
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let s = 0;
    for (const [kx, ky, a, p] of waves) s += a * Math.sin(((kx * x + ky * y) / size) * 6.283 + p);
    h[y * size + x] = s;
  }
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    const dx = h[y * size + ((x + 1) % size)] - h[y * size + ((x - 1 + size) % size)];
    const dy = h[((y + 1) % size) * size + x] - h[((y - 1 + size) % size) * size + x];
    const n = new THREE.Vector3(-dx * 1.5, -dy * 1.5, 1).normalize();
    data[i * 4] = (n.x * 0.5 + 0.5) * 255; data[i * 4 + 1] = (n.y * 0.5 + 0.5) * 255; data[i * 4 + 2] = (n.z * 0.5 + 0.5) * 255; data[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Geometría: cuadrado denso en el centro y anillo grosero alrededor (sin solapes). */
function makeWaterGeometry(inner: number, seg: number, outer: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const grid = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number) => {
    const base = pos.length / 3;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) pos.push(x0 + ((x1 - x0) * i) / nx, 0, z0 + ((z1 - z0) * j) / nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = base + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  };
  const h = inner / 2;
  grid(-h, -h, h, h, seg, seg);
  const o = outer / 2;
  grid(-o, -o, o, -h, 8, 8); grid(-o, h, o, o, 8, 8); grid(-o, -h, -h, h, 8, 8); grid(h, -h, o, h, 8, 8);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export class Water {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;
  private spacing: number;

  constructor(depthTex: THREE.Texture, gridOrigin: THREE.Vector2, gridSize: THREE.Vector2, waveLayers: number) {
    const inner = 700, seg = waveLayers >= 4 ? 280 : waveLayers >= 3 ? 220 : 140;
    this.spacing = inner / seg;
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      fog: true,
      uniforms: {
        ...THREE.UniformsLib.fog,
        ...atmo,
        uSunDirF: atmo.uSunDir, uSunGlowF: atmo.uSunGlow,
        uDepth: { value: depthTex },
        uGridOrigin: { value: gridOrigin }, // en coordenadas de render
        uGridSize: { value: gridSize },
        uWorldOffset: { value: new THREE.Vector2() }, // origen de render en coords de mundo
        uNormalMap: { value: makeWaveNormalMap() },
        uOpenSeaX: { value: 2250 },
      },
      defines: { WAVES: waveLayers },
      vertexShader: /* glsl */ `
        uniform float uTime; uniform vec2 uWorldOffset; uniform sampler2D uDepth; uniform vec2 uGridOrigin; uniform vec2 uGridSize; uniform float uOpenSeaX;
        varying vec3 vWorld; varying vec3 vNormalW; varying float vDepth; varying float vCrest; varying vec2 vWorldXZ;
        float depthAt(vec2 rp) {
          vec2 uv = (rp - uGridOrigin) / uGridSize;
          if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 14.0;
          float h = (texture2D(uDepth, uv).r * 255.0 - 128.0) / 10.0;
          return -h;
        }
        void gerstner(vec2 dir, float wl, float amp, float steep, vec2 p, inout vec3 disp, inout vec3 tx, inout vec3 tz) {
          float k = 6.2831 / wl; float c = sqrt(9.8 / k); vec2 d = normalize(dir);
          float f = k * (dot(d, p) - c * uTime); float q = steep / (k * amp * float(WAVES));
          float co = cos(f), si = sin(f);
          disp += vec3(q * amp * d.x * co, amp * si, q * amp * d.y * co);
          tx += vec3(-q * d.x * d.x * k * amp * si, d.x * k * amp * co, -q * d.x * d.y * k * amp * si);
          tz += vec3(-q * d.x * d.y * k * amp * si, d.y * k * amp * co, -q * d.y * d.y * k * amp * si);
        }
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vec2 world = wp.xz + uWorldOffset;
          float depth = depthAt(wp.xz);
          float open = mix(0.18, 1.0, smoothstep(uOpenSeaX - 150.0, uOpenSeaX + 200.0, world.x));
          float shoal = smoothstep(0.0, 3.0, depth);
          float a = open * mix(0.25, 1.0, shoal);
          vec3 disp = vec3(0.0), tx = vec3(1.0, 0.0, 0.0), tz = vec3(0.0, 0.0, 1.0);
          gerstner(vec2(-0.8, 0.6), 38.0, 0.42 * a, 0.55, world, disp, tx, tz);
          gerstner(vec2(-0.5, 0.9), 21.0, 0.22 * a, 0.5, world, disp, tx, tz);
          #if WAVES > 2
          gerstner(vec2(-1.0, 0.2), 11.0, 0.10 * a, 0.45, world, disp, tx, tz);
          #endif
          #if WAVES > 3
          gerstner(vec2(-0.3, 1.0), 6.5, 0.05 * a, 0.4, world, disp, tx, tz);
          #endif
          wp.xyz += disp;
          vCrest = disp.y / max(0.5 * a, 0.05);
          vNormalW = normalize(cross(tz, tx));
          vWorld = wp.xyz; vDepth = depth; vWorldXZ = world;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        ${SKY_GLSL}
        ${NOISE_GLSL}
        ${FOG_PARS_FRAG}
        uniform sampler2D uNormalMap;
        varying vec3 vWorld; varying vec3 vNormalW; varying float vDepth; varying float vCrest; varying vec2 vWorldXZ;
        void main() {
          vec3 V = normalize(cameraPosition - vWorld);
          float dist = length(cameraPosition - vWorld);
          vec2 uv1 = vWorldXZ / 9.0 + vec2(uTime * 0.03, uTime * 0.017);
          vec2 uv2 = vWorldXZ / 23.0 - vec2(uTime * 0.012, -uTime * 0.021);
          vec3 n1 = texture2D(uNormalMap, uv1).xyz * 2.0 - 1.0;
          vec3 n2 = texture2D(uNormalMap, uv2).xyz * 2.0 - 1.0;
          float detail = mix(0.55, 0.12, smoothstep(30.0, 600.0, dist));
          vec3 N = normalize(vNormalW + vec3(n1.x + n2.x, 0.0, n1.y + n2.y) * detail);
          float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
          vec3 R = reflect(-V, N); R.y = abs(R.y);
          vec3 refl = skyColor(R, false);
          // cuerpo del agua: turquesa en poca profundidad, azul oscuro mar adentro
          float d = max(vDepth, 0.0);
          vec3 shallow = vec3(0.10, 0.42, 0.42), deep = vec3(0.012, 0.075, 0.11);
          float lightAmt = max(uSunDir.y, 0.0) * 0.9 + 0.1;
          vec3 body = mix(shallow, deep, smoothstep(0.3, 7.0, d)) * (uSunColor * 0.6 * lightAmt + uHorizon * 0.5);
          body *= mix(1.0, 0.25, uNight);
          vec3 col = mix(body, refl, fres);
          // sol: destello fuerte y brillos sueltos
          float sp = max(dot(R, uSunDir), 0.0);
          col += uSunColor * (pow(sp, 900.0) * 60.0 + pow(sp, 90.0) * 1.2) * (1.0 - uNight) * step(0.0, uSunDir.y);
          // espuma: orilla y crestas
          float fn = fbm(vWorldXZ * 0.45 + uTime * 0.15);
          float shore = 1.0 - smoothstep(0.05, 0.9 + fn * 0.6, d);
          float crest = smoothstep(0.75, 1.3, vCrest + fn * 0.4) * 0.6;
          float foam = clamp(max(shore * smoothstep(0.35, 0.7, fn + 0.25 * sin(uTime * 1.3 + d * 6.0)), crest), 0.0, 1.0);
          vec3 foamCol = (uSunColor * lightAmt * 0.9 + uHorizon * 0.5) * mix(1.0, 0.2, uNight);
          col = mix(col, foamCol, foam * 0.85);
          float alpha = mix(0.55, 0.97, smoothstep(0.0, 3.0, d));
          alpha = max(alpha, fres);
          alpha = max(alpha, foam);
          gl_FragColor = vec4(col, alpha);
          #ifdef USE_FOG
            gl_FragColor.rgb = applyFog(gl_FragColor.rgb, vWorld);
          #endif
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(makeWaterGeometry(inner, seg, 16000), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  update(cameraRenderPos: THREE.Vector3, worldOffset: THREE.Vector2, gridOriginRender: THREE.Vector2) {
    const s = this.spacing * 4;
    this.mesh.position.set(Math.round(cameraRenderPos.x / s) * s, 0, Math.round(cameraRenderPos.z / s) * s);
    this.material.uniforms.uWorldOffset.value.copy(worldOffset);
    this.material.uniforms.uGridOrigin.value.copy(gridOriginRender);
  }
}
