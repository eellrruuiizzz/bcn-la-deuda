// Bucle principal: une mundo, físicas, coche, cámara, luz del día/noche, mar y HUD.
import * as THREE from 'three';
import type RAPIER_T from '@dimforge/rapier3d-compat';
import { initPhysics } from './physics';
import { Input } from './input';
import { GameClock } from './clock';
import { loadPreset, gpuName, type Preset } from './settings';
import { Renderer } from '../render/Renderer';
import { atmo, computeLight, installAtmosphere } from '../render/atmosphere';
import { Sky } from '../render/Sky';
import { Water } from '../render/Water';
import { setMaxAnisotropy, texturesReady } from '../render/textures';
import { World } from '../world/World';
import { LAND_Y } from '../world/constants';
import { Car } from '../vehicles/Car';
import { CAR_SPECS } from '../vehicles/CarModel';
import { CameraRig } from '../player/CameraRig';
import { Hud } from '../ui/Hud';

const params = new URLSearchParams(location.search);

export class Game {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.4, 9000);
  preset!: Preset;
  renderer!: Renderer;
  physics!: RAPIER_T.World;
  input: Input;
  clock!: GameClock;
  world!: World;
  sky = new Sky();
  water!: Water;
  car!: Car;
  rig!: CameraRig;
  hud!: Hud;
  sun = new THREE.DirectionalLight(0xffffff, 3);
  headlight = new THREE.SpotLight(0xfff2dd, 0, 60, 0.55, 0.5, 1.3);
  /** luz de ciudad: de noche rebote anaranjado de las farolas desde abajo y cielo azulado arriba */
  cityLight = new THREE.HemisphereLight(0x3a4a70, 0x6a4020, 0);
  private pmrem!: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private envTimer = 0;
  private lastEnvElev = 999;
  private acc = 0;
  private running = false;
  private last = performance.now();
  money = 0;
  special = 0.35; // barra del Modo Calle
  specialTime = 0;
  timeScale = 1;
  frozenTime = params.has('hora');

  constructor(private canvas: HTMLCanvasElement) {
    this.input = new Input(canvas);
    installAtmosphere();
  }

  async load(progress: (f: number, label: string) => void) {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) throw new Error('Tu navegador no soporta WebGL2');
    this.preset = loadPreset(gl);
    console.info('[BCN] GPU:', gpuName(gl), '→ preset', this.preset.name);
    this.renderer = new Renderer(this.canvas, this.preset, this.scene, this.camera);
    setMaxAnisotropy(Math.min(8, this.renderer.renderer.capabilities.getMaxAnisotropy()));
    this.pmrem = new THREE.PMREMGenerator(this.renderer.renderer);
    progress(0.05, 'Iniciando físicas…');
    this.physics = await initPhysics();
    progress(0.1, 'Cargando Barcelona…');
    this.world = new World(this.scene, this.physics, this.preset);
    await this.world.load((f) => progress(0.1 + f, 'Cargando Barcelona…'));

    // reloj: empieza poco antes de la puesta de sol del día real (la escena inicial es al atardecer)
    this.clock = new GameClock(0);
    const sunset = this.clock.sunsetHour();
    this.clock.minutes = params.has('hora') ? Number(params.get('hora')) * 60 : (sunset - 0.8) * 60;

    // escena
    this.scene.fog = new THREE.FogExp2(0xaabbcc, 0.00045 * this.preset.fogDensity);
    this.scene.add(this.sky.mesh);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(this.preset.shadowMapSize, this.preset.shadowMapSize);
    const r = this.preset.shadowRange;
    Object.assign(this.sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 1200 });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target, this.cityLight);

    const g = this.world.manifest.grid;
    this.water = new Water(this.world.depthTexture, new THREE.Vector2(), new THREE.Vector2((g.nx - 1) * g.res, (g.nz - 1) * g.res), this.preset.waterDetail);
    this.scene.add(this.water.mesh);

    // coche inicial en la calle más cercana al punto de salida
    const sp = this.world.manifest.spawn;
    const sx = params.has('x') ? Number(params.get('x')) : sp.x, sz = params.has('z') ? Number(params.get('z')) : sp.z;
    const road = this.world.nearestRoad(sx, sz) ?? { x: sx, z: sz, heading: 0 };
    this.world.setOrigin(road.x, road.z);
    this.car = new Car(this.physics, CAR_SPECS[2], road.x, LAND_Y + 1, road.z, params.has('h') ? Number(params.get('h')) * Math.PI / 180 : road.heading);
    this.world.root.add(this.car.visual.root);
    this.car.visual.root.position.set(0, -1000, 0);
    this.scene.add(this.headlight, this.headlight.target);
    this.rig = new CameraRig(this.camera, this.physics);
    if (params.get('cam') === 'free') {
      this.rig.free = { pos: new THREE.Vector3(sx, Number(params.get('y') ?? 6), sz), yaw: Number(params.get('yaw') ?? 0) * Math.PI / 180, pitch: Number(params.get('pitch') ?? 0) * Math.PI / 180 };
    }

    // precargar los chunks cercanos antes de dejar jugar
    const focus = this.rig.free ? this.rig.free.pos : this.car.position.set(road.x, LAND_Y, road.z);
    const t0 = performance.now();
    while (performance.now() - t0 < 25000) {
      this.world.update(focus.x, focus.z, 6);
      await new Promise((res) => setTimeout(res, 16));
      const f = Math.min(1, this.world.loadedCount / 30);
      progress(0.3 + f * 0.6, 'Construyendo calles…');
      if (this.world.loadedCount >= 30 && this.world.pendingCount === 0) break;
    }
    progress(0.95, 'Texturas…');
    await texturesReady();
    this.hud = new Hud(document.getElementById('hud')!, this.world);
    this.updateLight(0, true);
    // compilar shaders antes de empezar para evitar tirones
    this.renderer.renderer.compile(this.scene, this.camera);
    progress(1, '¡Listo!');
  }

  start() {
    this.running = true;
    this.last = performance.now();
    document.getElementById('hud')!.classList.add('on');
    setTimeout(() => { this.hud.notify('Dani', 'Lo siento, bro.'); this.input.rumble(0.3, 0.6, 400); }, 2500);
    requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    if (!this.running) return;
    requestAnimationFrame(this.frame);
    const dtReal = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    this.step(dtReal);
  };

  step(dtReal: number) {
    const inp = this.input;
    inp.poll(dtReal);
    if (inp.consume('camera')) this.rig.cycle();
    if (inp.consume('reset')) { const r = this.world.nearestRoad(this.car.position.x, this.car.position.z); if (r) this.car.reset(r.x, LAND_Y + 1, r.z, r.heading); }
    if (inp.consume('lights')) this.car.setHeadlights(!this.car.headlightsOn);
    // Modo Calle (L3+R3 o Q+E): cámara lenta para el mundo, control total para el jugador
    if (inp.consume('special')) {
      if (this.specialTime > 0) this.specialTime = 0;
      else if (this.special > 0.15) this.specialTime = 8 * this.special;
    }
    if (this.specialTime > 0) {
      this.specialTime -= dtReal;
      this.special = Math.max(0, this.special - dtReal / 8);
      if (this.special <= 0) this.specialTime = 0;
    }
    const slow = this.specialTime > 0;
    this.timeScale = THREE.MathUtils.damp(this.timeScale, slow ? 0.4 : 1, 6, dtReal);
    this.renderer.setSlowmo(1 - (this.timeScale - 0.4) / 0.6);
    this.car.grip = slow ? 1.6 : 1;
    const dt = dtReal * this.timeScale;
    if (!this.frozenTime) this.clock.update(dt);
    atmo.uTime.value += dt;

    // físicas a paso fijo
    this.acc += dt;
    const h = 1 / 60;
    let steps = 0;
    while (this.acc >= h && steps < 4) {
      this.car.update(h, this.rig.free ? null : inp.actions);
      this.physics.step();
      this.acc -= h; steps++;
    }
    // la barra del Modo Calle se llena conduciendo rápido y derrapando
    const kmh = Math.abs(this.car.speed) * 3.6;
    if (!slow) this.special = Math.min(1, this.special + dtReal * (kmh > 80 ? 0.012 : 0) + (inp.actions.handbrake && kmh > 40 ? dtReal * 0.03 : 0));
    if (this.car.lastImpact > 0.1) { this.rig.addShake(this.car.lastImpact); inp.rumble(this.car.lastImpact, this.car.lastImpact, 200); }
    // caer al mar: volver a la calle
    if (this.car.position.y < -2) { const r = this.world.nearestRoad(this.car.position.x, this.car.position.z); if (r) this.car.reset(r.x, LAND_Y + 1, r.z, r.heading); }

    // mundo y origen flotante
    const focus = this.rig.free ? this.rig.free.pos : this.car.position;
    this.world.updateOrigin(focus.x, focus.z);
    this.world.update(focus.x, focus.z, 2);
    this.rig.update(dtReal, this.car, inp.actions, inp.cinematicHeld);
    const rp = this.world.toRender(this.car.position.x, this.car.position.z, new THREE.Vector3(), this.car.position.y);
    this.car.sync(new THREE.Vector3(this.car.position.x, this.car.position.y, this.car.position.z), dt);
    this.world.toRender(this.rig.pos.x, this.rig.pos.z, this.camera.position, this.rig.pos.y);
    const look = this.world.toRender(this.rig.look.x, this.rig.look.z, new THREE.Vector3(), this.rig.look.y);
    this.camera.lookAt(look);
    this.updateLight(dtReal);
    this.sky.update(this.camera.position, 1 - atmo.uNight.value * 0.8);
    this.water.update(this.camera.position, this.world.origin, new THREE.Vector2(this.world.manifest.grid.x0 - this.world.origin.x, this.world.manifest.grid.z0 - this.world.origin.y));
    // faros
    const fwd = this.car.forward(new THREE.Vector3());
    this.headlight.position.copy(rp).addScaledVector(fwd, 2.2).setY(rp.y + 0.7);
    this.headlight.target.position.copy(rp).addScaledVector(fwd, 20).setY(rp.y - 1);
    this.headlight.intensity = this.car.headlightsOn ? 60 : 0;

    const yaw = Math.atan2(fwd.x, fwd.z);
    this.hud.update(dtReal, {
      money: this.money, clock: this.clock.label(), kmh, special: this.special, specialActive: slow,
      info: this.hud.dev ? `${this.preset.name} · chunks ${this.world.loadedCount} · ${this.renderer.renderer.info.render.calls} dc · ${(this.renderer.renderer.info.render.triangles / 1e6).toFixed(2)}M tri · x ${focus.x.toFixed(0)} z ${focus.z.toFixed(0)}` : undefined,
    });
    this.hud.minimap.draw(focus.x, focus.z, this.rig.yaw, yaw);
    this.renderer.render(dtReal);
    inp.endFrame();
  }

  private updateLight(dt: number, force = false) {
    const { elevation, azimuth } = this.clock.sun();
    const elevDeg = elevation * 180 / Math.PI;
    const L = computeLight(elevDeg);
    // dirección hacia el sol en coords del juego (x = este, z = sur)
    const dir = new THREE.Vector3(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), -Math.cos(azimuth) * Math.cos(elevation));
    atmo.uSunDir.value.copy(dir);
    const moon = new THREE.Vector3(-dir.x, Math.max(0.35, -dir.y), -dir.z).normalize();
    atmo.uMoonDir.value.copy(moon);
    const night = L.night;
    const lightDir = elevDeg > -1 ? dir : moon;
    // luz direccional: sol (o luna de noche), sombras ajustadas a texel para que no tiemblen
    const target = this.camera.position.clone();
    const r = this.preset.shadowRange;
    const texel = (2 * r) / this.preset.shadowMapSize;
    target.x = Math.round(target.x / texel) * texel; target.z = Math.round(target.z / texel) * texel;
    this.sun.target.position.copy(target);
    this.sun.position.copy(target).addScaledVector(lightDir, 500);
    if (elevDeg > -1) { this.sun.color.copy(L.sunColor); this.sun.intensity = L.sunIntensity * THREE.MathUtils.smoothstep(elevDeg, -1, 3); }
    else { this.sun.color.setRGB(0.55, 0.65, 0.95); this.sun.intensity = 0.25; }
    (this.scene.fog as THREE.FogExp2).color.copy(L.fog);
    this.scene.environmentIntensity = L.ambient * 0.6;
    // de día: rebote cálido de las fachadas; de noche: cielo azulado y rebote de sodio de las farolas
    this.cityLight.color.setRGB(1.0, 0.9, 0.76).lerp(new THREE.Color(0.23, 0.29, 0.44), night);
    this.cityLight.groundColor.setRGB(0.62, 0.5, 0.38).lerp(new THREE.Color(0.45, 0.26, 0.12), night);
    this.cityLight.intensity = THREE.MathUtils.lerp(0.45 * Math.min(1, L.sunIntensity / 3), 1.6, night);
    this.renderer.setExposure(L.exposure);
    this.renderer.setNight(night);
    this.world.setNight(night);
    if (!this.car.headlightsOn && night > 0.6) this.car.setHeadlights(true);
    // mapa de entorno (reflejos) cuando cambia la luz
    this.envTimer -= dt;
    if (force || (this.envTimer <= 0 && Math.abs(elevDeg - this.lastEnvElev) > 0.6)) {
      this.envTimer = 2;
      this.lastEnvElev = elevDeg;
      const rt = this.pmrem.fromScene(this.sky.envScene, 0, 0.1, 500);
      this.scene.environment = rt.texture;
      this.envRT?.dispose();
      this.envRT = rt;
    }
  }
}
