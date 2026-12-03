// Material de fachada procedural por barrio: ventanas, balconeras con persianas, bajos comerciales,
// suciedad, medianeras, interiores falsos (interior mapping, el truco de GTA) y luces de noche.
import * as THREE from 'three';
import { patchShader, atmo } from '../render/atmosphere';
import { Style } from './constants';

/** Parámetros por estilo; los mismos que usan los balcones en geometría (deben coincidir con el shader). */
export interface StyleParams { groundH: number; floorH: number; colW: number; winW: number; winH: number; sill: number; balcony: number; shutter: [number, number, number]; palette: number[] }
export const STYLES: Record<number, StyleParams> = {
  [Style.Eixample]: { groundH: 4.6, floorH: 3.4, colW: 3.6, winW: 1.25, winH: 2.6, sill: 0.15, balcony: 1, shutter: [0.18, 0.32, 0.22], palette: [0xd8c7a8, 0xcdb898, 0xe2d4ba, 0xc9b08c, 0xd9cdb6, 0xbfa17e] },
  [Style.Raval]: { groundH: 4.0, floorH: 3.1, colW: 3.0, winW: 1.0, winH: 2.3, sill: 0.15, balcony: 1, shutter: [0.22, 0.30, 0.20], palette: [0xcfa98a, 0xd9b99a, 0xb99a7d, 0xd8c8a8, 0xc48e6e, 0xe0cdb0, 0xb7a58a] },
  [Style.Gotic]: { groundH: 4.3, floorH: 3.3, colW: 3.3, winW: 1.05, winH: 2.4, sill: 0.15, balcony: 1, shutter: [0.25, 0.28, 0.2], palette: [0xc9b08d, 0xd6c3a2, 0xbfa684, 0xd9c9ad, 0xae9576] },
  [Style.Born]: { groundH: 4.3, floorH: 3.3, colW: 3.3, winW: 1.05, winH: 2.4, sill: 0.15, balcony: 1, shutter: [0.2, 0.3, 0.24], palette: [0xd3b796, 0xc59f7f, 0xdcc6a6, 0xc8b190, 0xb88f70] },
  [Style.Barceloneta]: { groundH: 3.6, floorH: 2.9, colW: 2.6, winW: 0.95, winH: 2.1, sill: 0.15, balcony: 1, shutter: [0.2, 0.35, 0.3], palette: [0xe6d7b8, 0xd7a982, 0xeadfc8, 0xc9d1c4, 0xe3c39c, 0xd6c6a6, 0xcaa48a] },
  [Style.Modern]: { groundH: 4.5, floorH: 3.6, colW: 2.2, winW: 1.9, winH: 2.4, sill: 0.6, balcony: 0, shutter: [0.3, 0.3, 0.3], palette: [0xc9c7c2, 0xb8b6b1, 0xd8d4cc, 0xa9aaa8] },
  [Style.PobleSec]: { groundH: 4.0, floorH: 3.1, colW: 3.0, winW: 1.0, winH: 2.3, sill: 0.15, balcony: 1, shutter: [0.25, 0.3, 0.22], palette: [0xd5b494, 0xe0c9a8, 0xc6a588, 0xdbc6aa, 0xcf9f7c] },
  [Style.Church]: { groundH: 8, floorH: 8, colW: 6, winW: 1.2, winH: 4, sill: 1.5, balcony: 0, shutter: [0.2, 0.2, 0.2], palette: [0xb8a07c, 0xc4ab88, 0xa88f6c] },
  [Style.Industrial]: { groundH: 5, floorH: 5, colW: 5, winW: 3, winH: 1.5, sill: 2.8, balcony: 0, shutter: [0.3, 0.3, 0.3], palette: [0xb5b3ad, 0xa4a29c, 0xc2bdb2] },
};

const glslStyles = () => {
  const keys = Object.keys(STYLES).map(Number).sort((a, b) => a - b);
  return keys.map((k) => {
    const s = STYLES[k];
    return `${k === 0 ? 'if' : 'else if'} (st == ${k}) { gH = ${s.groundH.toFixed(2)}; fH = ${s.floorH.toFixed(2)}; colW = ${s.colW.toFixed(2)}; winW = ${s.winW.toFixed(2)}; winH = ${s.winH.toFixed(2)}; sill = ${s.sill.toFixed(2)}; shutterCol = vec3(${s.shutter.map((v) => v.toFixed(2)).join(',')}); balc = ${s.balcony.toFixed(1)}; }`;
  }).join('\n');
};

export function makeFacadeMaterial(plaster: { map: THREE.Texture; normalMap: THREE.Texture }, noise: THREE.Texture): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, normalMap: plaster.normalMap, normalScale: new THREE.Vector2(0.6, 0.6) });
  m.onBeforeCompile = (shader) => {
    patchShader(shader);
    shader.uniforms.uPlaster = { value: plaster.map };
    shader.uniforms.uNoise = { value: noise };
    shader.uniforms.uNight = atmo.uNight;
    shader.uniforms.uWet = atmo.uWet;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 aWall; attribute vec4 aInfo; attribute vec2 aStyle;
        varying vec2 vWall; varying vec4 vInfo; varying vec2 vStyle; varying vec3 vWorldN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWall = aWall; vInfo = aInfo; vStyle = aStyle; vWorldN = normalize(mat3(modelMatrix) * normal);`)
      // la UV del normal map de yeso en metros
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        #ifdef USE_NORMALMAP
          vNormalMapUv = aWall * 0.35;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uPlaster; uniform sampler2D uNoise; uniform float uNight; uniform float uWet;
        varying vec2 vWall; varying vec4 vInfo; varying vec2 vStyle; varying vec3 vWorldN;
        float fHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        // interior falso: devuelve color de la habitación vista a través de la ventana
        vec3 interiorRoom(vec3 vt, vec2 p, float seed, float lit, out float depthShade) {
          // p en [0,1]^2 dentro del hueco; habitación de profundidad 1.6 (relativa)
          vec3 ro = vec3(p, 0.0);
          vec3 rd = normalize(vec3(-vt.x, -vt.y, -max(vt.z, 0.05)));
          vec3 tb = (step(0.0, rd) - ro) / rd; // paredes x e y
          float tz = -1.6 / rd.z;
          float t = min(min(tb.x, tb.y), tz);
          vec3 hit = ro + rd * t;
          vec3 wallC = mix(vec3(0.75, 0.68, 0.58), vec3(0.62, 0.7, 0.72), fHash(vec2(seed, 3.1)));
          vec3 c;
          if (t == tz) { c = wallC * 0.85; float fur = step(hit.y, 0.35 + 0.3 * fHash(vec2(seed, 7.0))) * step(0.2, hit.x) * step(hit.x, 0.2 + 0.5 * fHash(vec2(seed, 9.0)));
            c = mix(c, vec3(0.35, 0.22, 0.15), fur); }
          else if (t == tb.y) { c = rd.y < 0.0 ? vec3(0.42, 0.28, 0.18) * (0.8 + 0.2 * fract(hit.x * 6.0)) : vec3(0.85, 0.83, 0.8); }
          else c = wallC;
          depthShade = clamp(1.0 - (-hit.z) * 0.35, 0.3, 1.0);
          return c;
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        int st = int(vStyle.x + 0.5);
        float party = vStyle.y;
        float gH = 4.0, fH = 3.2, colW = 3.0, winW = 1.0, winH = 2.3, sill = 0.15, balc = 1.0; vec3 shutterCol = vec3(0.2, 0.3, 0.2);
        ${glslStyles()}
        float edgeLen = vInfo.x, bH = vInfo.y, seed = vInfo.w;
        float u = vWall.x, v = vWall.y;
        vec3 plasterC = texture2D(uPlaster, vWall * 0.35).rgb;
        float n1 = texture2D(uNoise, vWall * vec2(0.05, 0.02) + seed).r;
        float streak = texture2D(uNoise, vec2(u * 0.35 + seed * 13.0, v * 0.015)).r;
        vec3 base = diffuseColor.rgb * mix(0.85, 1.12, plasterC.r) * (0.92 + 0.16 * n1);
        // suciedad: zócalo, churretones bajo las ventanas y bajo la cornisa
        float grime = smoothstep(1.6, 0.0, v) * 0.35 + smoothstep(0.55, 0.85, streak) * 0.18 + smoothstep(bH - 1.6, bH - 0.3, v) * 0.12;
        base *= 1.0 - grime;
        float roughOut = 0.88; float metalOut = 0.0; vec3 emissOut = vec3(0.0);
        float nCols = max(1.0, floor(edgeLen / colW));
        float cw = edgeLen / nCols;
        float col = floor(u / cw);
        float cx = (u - (col + 0.5) * cw);
        bool hasWin = party < 0.5 && edgeLen > 2.4 && v < bH - 0.9;
        // cornisa
        if (v > bH - 0.9 && v < bH - 0.55) base *= 0.82;
        if (v > bH - 0.55) base *= 1.06;
        float floorI = v < gH ? -1.0 : floor((v - gH) / fH);
        float fy = v < gH ? v : (v - gH) - floorI * fH;
        float rnd = fHash(vec2(col + seed * 31.0, floorI + 7.0));
        float aoMul = 1.0;
        if (party > 0.5) {
          // medianera: ladrillo/enlucido más oscuro y sucio
          base = diffuseColor.rgb * vec3(0.78, 0.72, 0.66) * (0.85 + 0.2 * n1);
        } else if (hasWin && floorI < 0.0) {
          // planta baja: tiendas, portales y persianas metálicas
          float shopW = min(cw - 0.5, 2.6);
          float shopRnd = fHash(vec2(col, seed * 17.0));
          if (abs(cx) < shopW * 0.5 && v < gH - 0.8 && v > 0.05 && st != 7) {
            if (shopRnd < 0.38) {
              // persiana metálica enrollable (con grafitis en Raval)
              float grooves = 0.82 + 0.18 * step(0.5, fract(v * 9.0));
              base = vec3(0.42, 0.43, 0.44) * grooves;
              if ((st == 1 || st == 6) && fHash(vec2(col, seed)) < 0.7) {
                float g = texture2D(uNoise, vec2(cx * 0.3, v * 0.25) + shopRnd * 9.0).g;
                vec3 tag = 0.5 + 0.5 * cos(6.2831 * (shopRnd * 3.0 + vec3(0.0, 0.33, 0.67)));
                base = mix(base, tag * 0.8, smoothstep(0.55, 0.6, g) * 0.85);
              }
              roughOut = 0.5; metalOut = 0.6;
            } else if (shopRnd < 0.85) {
              // escaparate con interior y luz
              float frame = step(shopW * 0.5 - 0.12, abs(cx)) + step(v, 0.45);
              if (frame > 0.5) { base = vec3(0.12, 0.11, 0.1); roughOut = 0.4; metalOut = 0.5; }
              else {
                vec3 shopC = 0.5 + 0.5 * cos(6.2831 * (shopRnd * 5.0 + vec3(0.0, 0.33, 0.67)));
                shopC = mix(vec3(dot(shopC, vec3(0.33))), shopC, 0.35);
                base = mix(vec3(0.04), shopC * 0.18, 0.5);
                roughOut = 0.05; metalOut = 0.0;
                emissOut = mix(vec3(1.0, 0.82, 0.58), shopC, 0.25) * (0.04 + uNight * 1.2) * smoothstep(0.2, 1.4, v);
              }
              // rótulo encima
              if (v > gH - 1.25 && v < gH - 0.85) { vec3 sc = 0.5 + 0.5 * cos(6.2831 * (shopRnd * 7.0 + vec3(0.1, 0.4, 0.7))); base = sc * 0.6; emissOut = sc * uNight * 0.9; }
            } else {
              // portal de madera
              base = vec3(0.26, 0.17, 0.1) * (0.8 + 0.2 * step(0.5, fract(cx * 2.0)));
              roughOut = 0.6;
            }
          } else {
            // zócalo de piedra
            if (v < 0.9) base = mix(base, vec3(0.5, 0.48, 0.45) * (0.85 + 0.2 * plasterC.r), 0.7);
          }
        } else if (hasWin) {
          float wH = balc > 0.5 ? winH : winH * 0.7;
          float wy0 = balc > 0.5 ? 0.0 : sill;
          bool inWin = abs(cx) < winW * 0.5 && fy > wy0 && fy < wy0 + wH;
          // marco/recercado de piedra alrededor de la ventana
          bool inFrame = abs(cx) < winW * 0.5 + 0.16 && fy > wy0 - 0.1 && fy < wy0 + wH + 0.22;
          if (inFrame && !inWin) { base = mix(base, vec3(0.86, 0.82, 0.74), 0.55); }
          if (inWin) {
            vec2 p = vec2((cx / winW) + 0.5, (fy - wy0) / wH);
            float state = fHash(vec2(col * 1.7 + seed, floorI * 3.1));
            // persianas de librillo (verdes): cerradas, a media altura o subidas
            float shutterH = state < 0.35 ? 1.0 : state < 0.6 ? 0.45 + 0.4 * fHash(vec2(state, seed)) : 0.0;
            if (st == 5) shutterH = 0.0;
            if (p.y > 1.0 - shutterH) {
              float slat = 0.75 + 0.25 * smoothstep(0.3, 0.7, fract(fy * 14.0));
              base = shutterCol * slat * (0.8 + 0.3 * fHash(vec2(col, seed)));
              roughOut = 0.6;
              aoMul = 0.9;
            } else {
              // cristal + habitación detrás (de cerca, interior falso; de lejos, versión barata)
              float lit = step(0.62, fHash(vec2(col + seed * 3.0, floorI * 5.3 + 1.0)));
              if (length(vViewPosition) > 90.0) {
                vec3 lampF = vec3(1.0, 0.78, 0.5);
                base = vec3(0.05, 0.055, 0.06);
                emissOut = lampF * (lit * uNight * 0.55 + 0.01);
                roughOut = 0.06; metalOut = 0.0;
              } else {
              vec3 V = normalize(vViewPosition);
              vec3 Nw = normalize(vWorldN);
              vec3 Tw = normalize(cross(vec3(0.0, 1.0, 0.0), Nw));
              vec3 viewW = normalize((vec4(V, 0.0) * viewMatrix).xyz); // punto -> cámara
              vec3 vt = vec3(dot(viewW, Tw), dot(viewW, vec3(0.0, 1.0, 0.0)), dot(viewW, Nw));
              float ds;
              vec3 room = interiorRoom(vt, p, col * 13.0 + floorI * 7.0 + seed * 101.0, lit, ds);
              vec3 lamp = vec3(1.0, 0.78, 0.5) * (0.9 + 0.3 * fHash(vec2(col, floorI)));
              base = room * 0.12 * ds;
              emissOut = room * lamp * ds * (lit * uNight * 0.9 + 0.025);
              // carpintería
              float mull = step(abs(p.x - 0.5), 0.025) + step(p.x, 0.04) + step(0.96, p.x) + step(p.y, 0.03);
              if (st == 5) mull = step(0.97, fract(p.x * 2.0));
              if (mull > 0.5) { base = st == 5 ? vec3(0.2) : vec3(0.45, 0.4, 0.33); emissOut = vec3(0.0); roughOut = 0.5; }
              else { roughOut = 0.04; metalOut = 0.0; }
              if (st == 5) { base = mix(base, vec3(0.1, 0.13, 0.16), 0.6); }
              }
            }
          }
          // sombra de contacto bajo el balcón
          if (balc > 0.5 && abs(cx) < winW * 0.5 + 0.35 && fy > wy0 + wH + 0.25 && fy < wy0 + wH + 0.9) aoMul *= 0.88;
        }
        base *= aoMul;
        // humedad con lluvia
        base *= 1.0 - uWet * 0.25;
        diffuseColor.rgb = base;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughOut, roughOut * 0.4, uWet);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = metalOut;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += emissOut;`)
      // en cristales y persianas el normal map de yeso no aplica
      .replace('#include <normal_fragment_maps>', `
        #ifdef USE_NORMALMAP
          vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
          mapN.xy *= normalScale * (roughOut > 0.7 ? 1.0 : 0.05);
          normal = normalize( tbn * mapN );
        #endif`);
  };
  m.customProgramCacheKey = () => 'facade-v1';
  return m;
}
