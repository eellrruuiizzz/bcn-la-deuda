// Carga de modelos GLB compartidos.
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map<string, Promise<GLTF>>();

export function loadGLTF(name: string): Promise<GLTF> {
  let p = cache.get(name);
  if (!p) { p = loader.loadAsync(`${import.meta.env.BASE_URL}models/${name}`); cache.set(name, p); }
  return p;
}

export const clips = new Map<string, THREE.AnimationClip>();
