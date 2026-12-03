// Personaje animado (provisional: maniquí "Xbot" de los ejemplos de three.js, con animaciones de Mixamo).
// Se tiñe por partes para Izan, peatones y turistas. Preparado para sustituirlo por modelos realistas.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';

export type AnimName = 'idle' | 'walk' | 'run';

export interface Outfit { body: number; joints: number }

/**
 * Reasigna las animaciones de un modelo Mixamo (origen) a otro (destino) con poses de reposo distintas.
 * Para cada hueso: giro de la animación respecto al reposo del origen, en los ejes locales del hueso,
 * aplicado sobre el reposo del destino:  destino(t) = reposoDestino · reposoOrigen⁻¹ · origen(t).
 * Como los huesos Mixamo comparten convención de ejes, el giro de la raíz de cada archivo no influye.
 */
export function retargetClips(target: GLTF, source: GLTF, names: string[] = ['idle', 'walk', 'run']): THREE.AnimationClip[] {
  const bindOf = (g: GLTF) => {
    const m = new Map<string, THREE.Quaternion>();
    let sm: THREE.SkinnedMesh | null = null;
    g.scene.traverse((o) => { if (!sm && (o as THREE.SkinnedMesh).isSkinnedMesh) sm = o as THREE.SkinnedMesh; });
    if (!sm) return m;
    const skel = (sm as THREE.SkinnedMesh).skeleton;
    // pose de enlace sin tocar el original: calcularla a partir de las matrices inversas de enlace
    skel.bones.forEach((b, i) => {
      const world = skel.boneInverses[i].clone().invert();
      const parentIdx = skel.bones.indexOf(b.parent as THREE.Bone);
      const local = parentIdx >= 0 ? skel.boneInverses[parentIdx].clone().multiply(world) : world;
      const q = new THREE.Quaternion(); local.decompose(new THREE.Vector3(), q, new THREE.Vector3());
      m.set(b.name, parentIdx >= 0 ? q : b.quaternion.clone());
    });
    return m;
  };
  const tb = bindOf(target), sb = bindOf(source);
  const out: THREE.AnimationClip[] = [];
  const q = new THREE.Quaternion(), d = new THREE.Quaternion();
  for (const n of names) {
    const clip = source.animations.find((c) => c.name.toLowerCase() === n);
    if (!clip) continue;
    const r = clip.clone();
    r.name = n;
    r.tracks = r.tracks.filter((t) => t.name.endsWith('.quaternion'));
    for (const t of r.tracks) {
      const bone = t.name.slice(0, -'.quaternion'.length);
      const tq = tb.get(bone), sq = sb.get(bone);
      if (!tq || !sq) continue;
      const sInv = sq.clone().invert();
      const vals = t.values as unknown as number[];
      for (let i = 0; i < vals.length; i += 4) {
        q.fromArray(vals, i);
        d.copy(sInv).multiply(q); // giro respecto al reposo del origen
        q.copy(tq).multiply(d);
        q.toArray(vals, i);
      }
    }
    out.push(r);
  }
  return out;
}

export class CharacterModel {
  readonly root = new THREE.Group();
  readonly mixer: THREE.AnimationMixer;
  private actions = new Map<AnimName, THREE.AnimationAction>();
  private current: AnimName | null = null;
  readonly bones = new Map<string, THREE.Bone>();
  readonly meshes: THREE.SkinnedMesh[] = [];
  /** pose extra (puñetazo, caída) aplicada tras la animación */
  punchT = -1;
  fallT = -1;
  /** bajar los brazos (rad) cuando el reposo del modelo es en T y las animaciones se hicieron en A */
  armFix = 0;
  /** desplazamiento vertical del modelo (apoyar los pies en el suelo) */
  footOffset = 0;
  /** 0..1: pose de salto (en el aire) */
  air = 0;

  constructor(gltf: GLTF, outfit: Outfit | null, scale = 1, clipsOverride?: THREE.AnimationClip[]) {
    const model = cloneSkinned(gltf.scene) as THREE.Object3D;
    model.scale.setScalar(scale);
    model.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (m.isSkinnedMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
        this.meshes.push(m);
        const src = m.material as THREE.MeshStandardMaterial;
        if (outfit) {
          const isJoints = /Joints/i.test(src.name);
          m.material = new THREE.MeshStandardMaterial({ color: isJoints ? outfit.joints : outfit.body, roughness: isJoints ? 0.6 : 0.85, metalness: 0 });
        } else {
          // modelo con texturas propias: variar un poco el tono de la ropa
          const mm = src.clone();
          mm.color.setHSL(Math.random(), 0.15, 0.85 + Math.random() * 0.15);
          mm.roughness = 0.8;
          m.material = mm;
        }
      }
      if ((o as THREE.Bone).isBone) this.bones.set(o.name.replace(/^mixamorig\d*:?/, ''), o as THREE.Bone); // GLTFLoader quita los ':'
    });
    this.root.add(model);
    this.mixer = new THREE.AnimationMixer(model);
    const nodeNames = new Set<string>();
    model.traverse((o) => nodeNames.add(o.name));
    for (const clip0 of clipsOverride ?? gltf.animations) {
      const n = clip0.name.toLowerCase() as AnimName;
      if (n === 'idle' || n === 'walk' || n === 'run') {
        // quitar pistas de huesos que no existen (p. ej. los ojos en las mallas ligeras)
        let clip = clip0;
        if (clip0.tracks.some((t) => !nodeNames.has(t.name.slice(0, t.name.lastIndexOf('.'))))) {
          clip = clip0.clone();
          clip.tracks = clip.tracks.filter((t) => nodeNames.has(t.name.slice(0, t.name.lastIndexOf('.'))));
        }
        const a = this.mixer.clipAction(clip);
        a.play();
        a.setEffectiveWeight(0);
        this.actions.set(n, a);
      }
    }
    this.play('idle', 0);
  }

  setShadow(on: boolean) { for (const m of this.meshes) m.castShadow = on; }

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

  private static _q = new THREE.Quaternion();
  private static _p = new THREE.Quaternion();
  private static _ax = new THREE.Vector3();
  update(dt: number) {
    this.mixer.update(dt);
    if (this.armFix) {
      this.root.updateMatrixWorld(true);
      const ax = CharacterModel._ax.set(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(CharacterModel._q));
      for (const [name, sign] of [['LeftArm', -1], ['RightArm', 1]] as const) {
        const b = this.bones.get(name);
        if (!b || !b.parent) continue;
        const world = b.getWorldQuaternion(new THREE.Quaternion());
        const parent = b.parent.getWorldQuaternion(CharacterModel._p);
        const r = new THREE.Quaternion().setFromAxisAngle(ax, sign * this.armFix);
        b.quaternion.copy(parent.invert().multiply(r.multiply(world)));
      }
    }
    // en el aire: rodillas recogidas y brazos arriba
    if (this.air > 0.01) {
      const a = this.air;
      const rot = (n: string, x: number, z = 0) => { const b = this.bones.get(n); if (b) { b.rotation.x += x * a; b.rotation.z += z * a; } };
      rot('LeftUpLeg', -0.9); rot('RightUpLeg', -0.5);
      rot('LeftLeg', 1.2); rot('RightLeg', 0.8);
      rot('LeftArm', -0.6, 0.4); rot('RightArm', -0.6, -0.4);
    }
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
      this.root.children[0].position.y = this.footOffset;
    }
  }
}
