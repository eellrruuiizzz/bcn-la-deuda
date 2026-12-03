// Renderizador: WebGL2 + postprocesado (bloom, tone mapping ACES, gradación de color cálida,
// viñeteado, grano y SMAA). WebGPU queda pendiente (ver PROGRESO.md).
import * as THREE from 'three';
import {
  EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode,
  VignetteEffect, NoiseEffect, BlendFunction, Effect,
} from 'postprocessing';
import type { Preset } from '../core/settings';

class ExposureEffect extends Effect {
  constructor() {
    super('ExposureEffect', /* glsl */ `
      uniform float uExposure;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) { outputColor = vec4(inputColor.rgb * uExposure, inputColor.a); }`,
    { uniforms: new Map([['uExposure', new THREE.Uniform(1)]]) });
  }
}

class GradeEffect extends Effect {
  constructor() {
    super('GradeEffect', /* glsl */ `
      uniform vec3 uLift; uniform vec3 uGain; uniform float uSat; uniform float uContrast; uniform float uSlowmo;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec3 c = inputColor.rgb;
        c = c * uGain + uLift * (1.0 - c);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, uSat + uSlowmo * 0.35);
        c = (c - 0.5) * uContrast + 0.5;
        // Modo Calle: bordes desaturados y tinte
        float r = length(uv - 0.5);
        c = mix(c, c * vec3(1.05, 0.95, 0.85), uSlowmo * smoothstep(0.2, 0.7, r));
        outputColor = vec4(clamp(c, 0.0, 1.0), inputColor.a);
      }`, {
      uniforms: new Map<string, THREE.Uniform>([
        ['uLift', new THREE.Uniform(new THREE.Vector3(0.012, 0.006, 0.0))],
        ['uGain', new THREE.Uniform(new THREE.Vector3(1.03, 1.0, 0.95))],
        ['uSat', new THREE.Uniform(1.08)],
        ['uContrast', new THREE.Uniform(1.06)],
        ['uSlowmo', new THREE.Uniform(0)],
      ]),
    });
  }
}

export class Renderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly composer: EffectComposer;
  readonly grade = new GradeEffect();
  private exposure = new ExposureEffect();
  private bloom?: BloomEffect;
  private toneMapping: ToneMappingEffect;
  private renderPass: RenderPass;

  /** escala de resolución interna (resolución dinámica) */
  scale = 1;
  private basePR = 1;
  private emaDt = 1 / 60;
  private adaptT = 0;
  private adaptive: boolean;

  constructor(canvas: HTMLCanvasElement, preset: Preset, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.adaptive = preset.adaptive && !new URLSearchParams(location.search).has('sinadaptar');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: true, logarithmicDepthBuffer: false });
    this.basePR = Math.min(devicePixelRatio, preset.pixelRatio) * preset.renderScale;
    this.renderer.setPixelRatio(this.basePR);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.composer = new EffectComposer(this.renderer, { frameBufferType: THREE.HalfFloatType });
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);
    this.toneMapping = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
    const effects: Effect[] = [];
    if (preset.bloom) {
      this.bloom = new BloomEffect({ intensity: 0.9, luminanceThreshold: 0.85, luminanceSmoothing: 0.25, mipmapBlur: true, radius: 0.7, resolutionScale: preset.name === 'medio' || preset.name === 'bajo' ? 0.5 : 1 });
      effects.push(this.bloom);
    }
    effects.push(this.exposure, this.toneMapping, this.grade, new VignetteEffect({ offset: 0.3, darkness: 0.45 }));
    const noise = new NoiseEffect({ blendFunction: BlendFunction.SOFT_LIGHT, premultiply: false });
    noise.blendMode.opacity.value = 0.06;
    effects.push(noise);
    this.composer.addPass(new EffectPass(camera, ...effects));
    if (preset.antialias === 'smaa') this.composer.addPass(new EffectPass(camera, new SMAAEffect({ preset: SMAAPreset.MEDIUM })));
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  setExposure(e: number) {
    this.exposure.uniforms.get('uExposure')!.value = e;
  }

  setNight(night: number) {
    if (this.bloom) {
      this.bloom.intensity = 0.7 + night * 0.9;
      this.bloom.luminanceMaterial.threshold = 0.9 - night * 0.35;
    }
    const g = this.grade.uniforms;
    (g.get('uLift')!.value as THREE.Vector3).set(0.012 - night * 0.01, 0.006 - night * 0.002, night * 0.012);
    (g.get('uGain')!.value as THREE.Vector3).set(1.04 - night * 0.06, 1.0, 0.95 + night * 0.07);
  }

  setSlowmo(v: number) { this.grade.uniforms.get('uSlowmo')!.value = v; }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h, false);
  }

  /** llamadas de dibujo y triángulos del último fotograma (todas las pasadas, sombras incluidas) */
  stats = { calls: 0, tris: 0 };
  /** Ajusta la resolución interna para acercarse a 60 FPS (rawDt = tiempo real del fotograma). */
  adapt(rawDt: number) {
    if (!this.adaptive || rawDt <= 0 || rawDt > 0.5) return;
    this.emaDt += (rawDt - this.emaDt) * 0.05;
    this.adaptT += rawDt;
    if (this.adaptT < 1) return;
    this.adaptT = 0;
    const prev = this.scale;
    if (this.emaDt > 1 / 55) this.scale = Math.max(0.6, this.scale - 0.06);
    else if (this.emaDt < 1 / 66) this.scale = Math.min(1, this.scale + 0.04);
    if (prev !== this.scale) { this.renderer.setPixelRatio(this.basePR * this.scale); this.resize(); }
  }

  render(dt: number) {
    const info = this.renderer.info;
    info.autoReset = false;
    info.reset();
    this.composer.render(dt);
    this.stats.calls = info.render.calls;
    this.stats.tris = info.render.triangles;
  }
}
