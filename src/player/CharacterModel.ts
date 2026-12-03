// Personaje animado (provisional: maniquí "Xbot" de los ejemplos de three.js, con animaciones de Mixamo).
// Se tiñe por partes para Izan, peatones y turistas. Preparado para sustituirlo por modelos realistas.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';

export type AnimName = 'idle' | 'walk' | 'run';

export interface Outfit { body: number; joints: number }

export class CharacterModel {
  readonly root = new THREE.Group();
  readonly mixer: THREE.AnimationMixer;
  private actions = new Map<AnimName, THREE.AnimationAction>();
  private current: AnimName | null = null;
  readonly bones = new Map<string, THREE.Bone>();
  /** pose extra (puñetazo, caída) aplicada tras la animación */
  punchT = -1;
  fallT = -1;

  constructor(gltf: GLTF, outfit: Outfit, scale = 1) {
    const model = cloneSkinned(gltf.scene) as THREE.Object3D;
    model.scale.setScalar(scale);
    model.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (m.isSkinnedMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
        const src = m.material as THREE.MeshStandardMaterial;
        const isJoints = /Joints/i.test(src.name);
        m.material = new THREE.MeshStandardMaterial({ color: isJoints ? outfit.joints : outfit.body, roughness: isJoints ? 0.6 : 0.85, metalness: 0 });
      }
      if ((o as THREE.Bone).isBone) this.bones.set(o.name.replace('mixamorig:', ''), o as THREE.Bone);
    });
    this.root.add(model);
    this.mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) {
      const n = clip.name.toLowerCase() as AnimName;
      if (n === 'idle' || n === 'walk' || n === 'run') {
        const a = this.mixer.clipAction(clip);
        a.play();
        a.setEffectiveWeight(0);
        this.actions.set(n, a);
      }
    }
    this.play('idle', 0);
  }

  play(name: AnimName, fade = 0.25, timeScale = 1) {
    const next = this.actions.get(name);
    if (!next) return;
    next.timeScale = timeScale;
    if (this.current === name) return;
    const prev = this.current ? this.actions.get(this.current) : null;
    next.enabled = true;
    next.setEffectiveWeight(1);
    if (prev && fade > 0) { next.reset(); next.crossFadeFrom(prev, fade, true); }
    else for (const [k, a] of this.actions) a.setEffectiveWeight(k === name ? 1 : 0);
    this.current = name;
  }

  update(dt: number) {
    this.mixer.update(dt);
    // puñetazo procedural con el brazo derecho
    if (this.punchT >= 0) {
      this.punchT += dt;
      const t = this.punchT / 0.35;
      const k = t < 0.4 ? t / 0.4 : Math.max(0, 1 - (t - 0.4) / 0.6);
      const arm = this.bones.get('RightArm'), fore = this.bones.get('RightForeArm'), spine = this.bones.get('Spine1');
      if (arm) { arm.rotation.x += -1.3 * k; arm.rotation.z += 0.9 * k; }
      if (fore) fore.rotation.z += -0.4 * (1 - k);
      if (spine) spine.rotation.y += -0.5 * k;
      if (t >= 1) this.punchT = -1;
    }
    // caída al suelo (atropello / golpe)
    if (this.fallT >= 0) {
      this.fallT += dt;
      const k = Math.min(1, this.fallT / 0.45);
      this.root.children[0].rotation.x = -Math.PI / 2 * (k * k);
      this.root.children[0].position.y = 0.15 * k;
    } else {
      this.root.children[0].rotation.x = 0;
      this.root.children[0].position.y = 0;
    }
  }
}
