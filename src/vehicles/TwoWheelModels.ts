// Modelos procedurales de dos ruedas: moto de reparto (scooter), bici de alquiler y patinete eléctrico.
import * as THREE from 'three';

export type TwoWheelKind = 'moto' | 'bici' | 'patinete';

const tube = (r: number, len: number, mat: THREE.Material) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);

function wheel(radius: number, width: number, rimColor: number): THREE.Group {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  const t = new THREE.Mesh(new THREE.TorusGeometry(radius - width * 0.5, width * 0.5, 6, 18), new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9 }));
  t.rotation.y = Math.PI / 2;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.25, radius * 0.25, width * 1.2, 8), new THREE.MeshStandardMaterial({ color: rimColor, metalness: 0.8, roughness: 0.3 }));
  hub.rotation.z = Math.PI / 2;
  spin.add(t, hub);
  g.add(spin);
  return g;
}

export interface TwoWheelVisual { root: THREE.Group; wheels: THREE.Group[]; seatY: number; standing: boolean }

export function buildTwoWheel(kind: TwoWheelKind, color: number): TwoWheelVisual {
  const root = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.6 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xb8bcc0, metalness: 0.9, roughness: 0.3 });
  let wheels: THREE.Group[] = [];
  let seatY = 0.8, standing = false;
  if (kind === 'moto') {
    // scooter de reparto con caja trasera
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 1.0), paint); body.position.set(0, 0.48, -0.25);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.5), dark); floor.position.set(0, 0.3, 0.25);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.75, 0.1), paint); shield.position.set(0, 0.65, 0.55); shield.rotation.x = -0.25;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.62), dark); seat.position.set(0, 0.74, -0.3);
    const bar = tube(0.025, 0.62, metal); bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.08, 0.5);
    const stem = tube(0.03, 0.45, metal); stem.position.set(0, 0.88, 0.58);
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.05), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d0, emissiveIntensity: 1 })); light.position.set(0, 1.0, 0.64);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), new THREE.MeshStandardMaterial({ color: 0xf2c400, roughness: 0.6 })); box.position.set(0, 1.0, -0.62);
    root.add(body, floor, shield, seat, bar, stem, light, box);
    const wf = wheel(0.24, 0.1, 0x777777), wr = wheel(0.24, 0.1, 0x777777);
    wf.position.set(0, 0.24, 0.68); wr.position.set(0, 0.24, -0.6);
    root.add(wf, wr); wheels = [wf, wr]; seatY = 0.78;
  } else if (kind === 'bici') {
    // bici de alquiler: cuadro bajo rojo y blanco con cesta
    const frameA = tube(0.03, 0.75, paint); frameA.position.set(0, 0.55, 0.12); frameA.rotation.x = 0.9;
    const frameB = tube(0.03, 0.6, paint); frameB.position.set(0, 0.62, -0.25); frameB.rotation.x = -0.3;
    const seatPost = tube(0.02, 0.4, metal); seatPost.position.set(0, 0.85, -0.3);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.24), dark); seat.position.set(0, 1.04, -0.32);
    const fork = tube(0.025, 0.7, metal); fork.position.set(0, 0.68, 0.48); fork.rotation.x = -0.25;
    const bar = tube(0.02, 0.55, metal); bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.05, 0.42);
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.26), new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.5 })); basket.position.set(0, 0.95, 0.66);
    root.add(frameA, frameB, seatPost, seat, fork, bar, basket);
    const wf = wheel(0.33, 0.05, 0xdddddd), wr = wheel(0.33, 0.05, 0xdddddd);
    wf.position.set(0, 0.33, 0.55); wr.position.set(0, 0.33, -0.5);
    root.add(wf, wr); wheels = [wf, wr]; seatY = 1.0;
  } else {
    // patinete eléctrico
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.75), dark); deck.position.set(0, 0.12, 0);
    const stem = tube(0.025, 1.0, metal); stem.position.set(0, 0.62, 0.36); stem.rotation.x = -0.12;
    const bar = tube(0.02, 0.48, dark); bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.1, 0.42);
    root.add(deck, stem, bar);
    const wf = wheel(0.11, 0.05, 0x333333), wr = wheel(0.11, 0.05, 0x333333);
    wf.position.set(0, 0.11, 0.42); wr.position.set(0, 0.11, -0.38);
    root.add(wf, wr); wheels = [wf, wr]; seatY = 0.15; standing = true;
  }
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  return { root, wheels, seatY, standing };
}
