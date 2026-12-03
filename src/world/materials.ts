// Materiales PBR de la ciudad (texturas CC0 de ambientCG + panot procedural).
import * as THREE from 'three';
import { pbr, makePanot, makeNoiseTexture } from '../render/textures';
import { atmo, patchShader } from '../render/atmosphere';
import { makeFacadeMaterial } from './facade';
import { makeRailingTexture } from './buildings';
import type { SurfaceKey } from './roads';

export class CityMaterials {
  readonly noise = makeNoiseTexture();
  readonly panot = makePanot();
  readonly facade: THREE.MeshStandardMaterial;
  readonly roof: THREE.MeshStandardMaterial;
  readonly terrain: THREE.MeshStandardMaterial;
  readonly surfaces = new Map<SurfaceKey, THREE.Material>();
  readonly balconySlab: THREE.MeshStandardMaterial;
  readonly balconyRail: THREE.MeshStandardMaterial;
  readonly quay: THREE.MeshStandardMaterial;
  readonly bark = pbr('bark');

  constructor() {
    const plaster = pbr('plaster');
    this.facade = makeFacadeMaterial(plaster, this.noise);
    const concrete = pbr('concrete');
    this.roof = new THREE.MeshStandardMaterial({ vertexColors: true, map: concrete.map, normalMap: concrete.normalMap, roughness: 0.9 });
    const sand = pbr('sand');
    // terreno: panot en tierra firme, arena en playa y fondo marino
    this.terrain = new THREE.MeshStandardMaterial({ map: this.panot.map, normalMap: this.panot.normalMap, roughness: 0.82, normalScale: new THREE.Vector2(0.8, 0.8) });
    this.terrain.onBeforeCompile = (shader) => {
      patchShader(shader);
      shader.uniforms.uSand = { value: sand.map };
      shader.uniforms.uWet = atmo.uWet;
      shader.uniforms.uNoise = { value: this.noise };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aSand; varying float vSand; varying float vY; varying vec2 vXZ;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSand = aSand; vY = position.y; vXZ = uv * 0.8;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uSand; uniform sampler2D uNoise; uniform float uWet; varying float vSand; varying float vY; varying vec2 vXZ;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec3 sandC = texture2D(uSand, vXZ / 3.0).rgb * vec3(1.05, 1.0, 0.92);
          float n = texture2D(uNoise, vXZ * 0.02).r;
          vec3 landC = diffuseColor.rgb * (0.85 + 0.3 * n);
          // arena mojada cerca del agua y fondo marino más oscuro con la profundidad
          sandC *= mix(1.0, 0.62, smoothstep(0.9, 0.2, vY));
          sandC *= mix(1.0, 0.45, smoothstep(0.0, -6.0, vY));
          diffuseColor.rgb = mix(landC, sandC, vSand) * (1.0 - uWet * 0.35);`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, 0.95, vSand);
          roughnessFactor = mix(roughnessFactor, 0.12, uWet * (1.0 - vSand) * smoothstep(0.3, 0.7, texture2D(uNoise, vXZ * 0.05).r + 0.3));`);
    };
    const asphalt = pbr('asphalt'), cobble = pbr('cobble'), paving = pbr('paving'), grass = pbr('grass');
    const wetAware = (m: THREE.MeshStandardMaterial) => {
      m.onBeforeCompile = (shader) => {
        patchShader(shader);
        shader.uniforms.uWet = atmo.uWet;
        shader.uniforms.uNoise = { value: this.noise };
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uWet; uniform sampler2D uNoise;')
          .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
            #ifdef USE_MAP
              float puddle = smoothstep(0.45, 0.62, texture2D(uNoise, vMapUv * 0.07).r);
            #else
              float puddle = 0.5;
            #endif
            roughnessFactor = mix(roughnessFactor, mix(0.25, 0.02, puddle), uWet);
            diffuseColor.rgb *= 1.0 - uWet * (0.3 + 0.25 * puddle);`);
      };
      m.customProgramCacheKey = () => 'wet';
      return m;
    };
    const flat = (o: THREE.MeshStandardMaterialParameters, layer: number) => wetAware(new THREE.MeshStandardMaterial({ ...o, polygonOffset: true, polygonOffsetFactor: -1 - layer, polygonOffsetUnits: -2 - layer * 2 }));
    this.surfaces.set('asphalt', flat({ map: asphalt.map, normalMap: asphalt.normalMap, roughnessMap: asphalt.roughnessMap, color: 0xc4c0b8 }, 2));
    this.surfaces.set('cobble', flat({ map: cobble.map, normalMap: cobble.normalMap, roughnessMap: cobble.roughnessMap, color: 0xd8cfc0 }, 2));
    this.surfaces.set('slab', flat({ map: paving.map, normalMap: paving.normalMap, roughnessMap: paving.roughnessMap, color: 0xd9d2c4 }, 1));
    this.surfaces.set('concrete', flat({ map: concrete.map, normalMap: concrete.normalMap, color: 0xb9b5ac, roughness: 0.85 }, 3));
    this.surfaces.set('cycle', flat({ map: asphalt.map, normalMap: asphalt.normalMap, color: 0x5f7a5c, roughness: 0.8 }, 3));
    this.surfaces.set('path', flat({ map: sand.map, color: 0xc9b48e, roughness: 1 }, 3));
    this.surfaces.set('grass', flat({ map: grass.map, normalMap: grass.normalMap, color: 0xa6b68a, roughness: 0.95 }, 1));
    this.surfaces.set('pitch', flat({ map: grass.map, color: 0x4f7a45, roughness: 0.9 }, 1));
    this.surfaces.set('pier', flat({ map: concrete.map, color: 0xa8a39a, roughness: 0.9 }, 1));
    this.surfaces.set('water', flat({ color: 0x1e3a44, roughness: 0.04, metalness: 0.1 }, 1));
    this.surfaces.set('marking', flat({ color: 0xe8e6df, roughness: 0.55, map: asphalt.map }, 5));
    this.surfaces.set('curb', new THREE.MeshStandardMaterial({ map: concrete.map, color: 0xc9c4b8, roughness: 0.75, side: THREE.DoubleSide }));
    this.surfaces.set('kerbslope', flat({ map: this.panot.map, normalMap: this.panot.normalMap, roughness: 0.82 }, 1));
    this.balconySlab = new THREE.MeshStandardMaterial({ color: 0xbdb3a3, roughness: 0.8 });
    this.balconyRail = new THREE.MeshStandardMaterial({ map: makeRailingTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6, color: 0x555555 });
    this.quay = new THREE.MeshStandardMaterial({ map: paving.map, color: 0x9a948a, roughness: 0.9 });
  }
}
