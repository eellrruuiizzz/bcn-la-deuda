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
import { Player } from '../player/Player';
import { loadGLTF } from './assets';
import { Traffic, type Obstacle } from '../world/Traffic';
import { Pedestrians } from '../world/Pedestrians';
import { Riders } from '../world/Riders';
import { R } from './physics';
import { GameAudio } from '../audio/Audio';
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
  /** coche que conduce Izan (null = a pie) */
  car: Car | null = null;
  /** coches con física (el actual y los aparcados por el jugador) */
  cars: Car[] = [];
  player!: Player;
  traffic!: Traffic;
  peds!: Pedestrians;
  riders!: Riders;
  private events!: RAPIER_T.EventQueue;
  audio = new GameAudio();
  private seaDist = 999;
  private seaTimer = 0;
  private vendorTimer = 20;
  private ambientTimer = 8;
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
  rawDt = 0;
  simTime = 0;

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
    this.scene.fog = new THREE.FogExp2(0xaabbcc, 0.00032 * this.preset.fogDensity);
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

    // salida: Izan a pie en la acera, con un coche aparcado al lado para robar (GDD: primer minuto)
    const sp = this.world.manifest.spawn;
    const sx = params.has('x') ? Number(params.get('x')) : sp.x, sz = params.has('z') ? Number(params.get('z')) : sp.z;
    const road = this.world.nearestRoad(sx, sz) ?? { x: sx, z: sz, heading: 0, w: 7 };
    this.world.setOrigin(road.x, road.z);
    const hd = params.has('h') ? Number(params.get('h')) * Math.PI / 180 : road.heading;
    const rx = -Math.cos(hd), rz = Math.sin(hd); // derecha del sentido de la calle
    const xbot = await loadGLTF('Xbot.glb');
    const footStart = !params.has('coche');
    // Izan en la acera; el coche aparcado junto al bordillo (según el ancho real de la calle)
    const sideP = road.w / 2 + (road.w >= 7 ? 2.0 : 0.7), sideC = Math.max(0, road.w / 2 - 1.0);
    this.player = new Player(this.physics, xbot, road.x + rx * sideP, LAND_Y, road.z + rz * sideP);
    this.player.heading = hd;
    this.world.root.add(this.player.model.root);
    const parked = new Car(this.physics, CAR_SPECS[2], road.x + rx * sideC + Math.sin(hd) * 4, LAND_Y + 0.6, road.z + rz * sideC + Math.cos(hd) * 4, hd);
    this.cars.push(parked);
    this.world.root.add(parked.visual.root);
    if (!footStart) this.enterCar(parked);
    this.scene.add(this.headlight, this.headlight.target);
    this.rig = new CameraRig(this.camera, this.physics);
    this.rig.footYaw = hd + 0.6;
    if (params.get('cam') === 'free') {
      this.rig.free = { pos: new THREE.Vector3(sx, Number(params.get('y') ?? 6), sz), yaw: Number(params.get('yaw') ?? 0) * Math.PI / 180, pitch: Number(params.get('pitch') ?? 0) * Math.PI / 180 };
    }
    this.events = new R.EventQueue(true);
    const dens = { bajo: [12, 14], medio: [22, 28], alto: [28, 36], ultra: [30, 40] }[this.preset.name];
    this.traffic = new Traffic(this.world, this.physics, dens[0]);
    // peatones y conductores con mallas ligeras (tools/simplify-models.ts); Izan con la completa
    const xbotLite = await loadGLTF('Xbot_lite.glb').catch(() => xbot);
    const michelle = await loadGLTF('Michelle_lite.glb').catch(() => null);
    this.peds = new Pedestrians(this.world, xbotLite, dens[1], michelle);
    this.riders = new Riders(this.world, this.physics, xbotLite, this.traffic, Math.round(dens[0] / 4));
    const rpos = (x: number, z: number, y = LAND_Y + 1.6) => this.world.toRender(x, z, new THREE.Vector3(), y);
    this.player.onPunch = (x, z, dx, dz) => {
      const hit = this.peds.punch(x, z, dx, dz);
      if (!hit) return;
      this.input.rumble(0.4, 0.2, 120);
      this.audio.punch(rpos(hit.x, hit.z));
      if (Math.random() < 0.35) setTimeout(() => this.audio.say('izan_golpe', null, { force: true }), 400);
    };
    this.peds.onKnocked = (p, byCar) => {
      if (byCar) { this.rig.addShake(0.25); this.input.rumble(0.6, 0.3, 160); this.audio.impact(rpos(p.x, p.z, LAND_Y + 0.8), 0.35); }
      const g = p.tourist ? (byCar ? 'turista_atropello' : 'turista_golpe') : byCar ? 'atropello' : 'golpe';
      setTimeout(() => this.audio.say(g, rpos(p.x, p.z), { voz: p.voz, force: true }), byCar ? 500 : 250);
    };
    this.peds.onScared = (p) => { if (Math.random() < 0.3) this.audio.say(p.tourist ? 'turista_susto' : 'susto', rpos(p.x, p.z), { voz: p.voz }); };
    this.riders.onHit = (r) => {
      const pos = rpos(r.x, r.z, LAND_Y + 0.8);
      this.audio.impact(pos, 0.5); this.rig.addShake(0.3); this.input.rumble(0.7, 0.4, 200);
      const p = this.peds.ejectDriver(r.x + 1.5, r.z, r.x, r.z);
      if (p) { const cv = this.car?.body.linvel(); this.peds.knock(p, cv?.x ?? 1, cv?.z ?? 0, true); }
    };
    this.traffic.onHonk = (c) => this.audio.horn(rpos(c.x, c.z, LAND_Y + 0.8), 0.3 + Math.random() * 0.4, 0.9 + Math.random() * 0.25);

    // precargar los chunks cercanos antes de dejar jugar
    const focus = this.rig.free ? this.rig.free.pos : this.player.position;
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
    this.audio.onSubtitle = (who, text, ms) => this.hud.subtitle(who, text, ms);
    setTimeout(() => { this.hud.notify('Dani', 'Lo siento, bro.'); this.input.rumble(0.3, 0.6, 400); this.audio.buzz(); }, 2500);
    requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    if (!this.running) return;
    requestAnimationFrame(this.frame);
    const raw = Math.max(0, (now - this.last) / 1000);
    this.last = now;
    this.rawDt = raw;
    // ?paso=fijo: cada fotograma avanza 1/30 s (pruebas automáticas en máquinas lentas)
    this.step(params.get('paso') === 'fijo' ? 1 / 30 : Math.min(raw, 0.05));
  };

  /** Subir a un coche (propio/aparcado). */
  enterCar(c: Car) {
    this.car = c;
    this.player.setInVehicle(true);
    if (!this.cars.includes(c)) this.cars.push(c);
    this.input.rumble(0.2, 0.4, 120);
  }

  exitCar() {
    const c = this.car!;
    if (Math.abs(c.speed) > 6) return;
    const f = c.forward(new THREE.Vector3());
    // sale por la puerta del conductor (lado izquierdo)
    const lx = f.z, lz = -f.x;
    this.player.teleport(c.position.x + lx * 1.5, LAND_Y + 0.05, c.position.z + lz * 1.5, Math.atan2(f.x, f.z));
    this.player.setInVehicle(false);
    this.rig.footYaw = Math.atan2(f.x, f.z);
    this.car = null;
    // limitar coches aparcados con física
    while (this.cars.length > 4) {
      const old = this.cars.shift()!;
      this.physics.removeRigidBody(old.body);
      old.visual.root.removeFromParent();
    }
  }

  /** △ / F: subir, bajar o robar el coche más cercano. */
  private tryEnterExit() {
    if (this.car) { this.exitCar(); return; }
    const p = this.player.position;
    let best: Car | null = null, bd = 4.2 ** 2;
    for (const c of this.cars) { const d = (c.position.x - p.x) ** 2 + (c.position.z - p.z) ** 2; if (d < bd) { bd = d; best = c; } }
    let npc = null;
    for (const n of this.traffic.cars) { const d = (n.x - p.x) ** 2 + (n.z - p.z) ** 2; if (d < bd) { bd = d; npc = n; best = null; } }
    if (best) { this.enterCar(best); return; }
    if (npc) {
      // robar: sacar al conductor y quedarse el coche
      const yaw = npc.dynamic ? new THREE.Euler().setFromQuaternion(npc.root.quaternion, 'YXZ').y : npc.yaw;
      const spec = { ...npc.spec, color: npc.color };
      const x = npc.x, z = npc.z;
      this.traffic.remove(npc);
      const car = new Car(this.physics, spec, x, LAND_Y + 0.3, z, yaw);
      this.world.root.add(car.visual.root);
      const lx = Math.cos(yaw), lz = -Math.sin(yaw);
      const drv = this.peds.ejectDriver(x + lx * 1.6, z + lz * 1.6, p.x, p.z);
      if (drv) this.audio.say('robo_coche', this.world.toRender(drv.x, drv.z, new THREE.Vector3(), LAND_Y + 1.6), { voz: drv.voz === 'turista' ? 'hombre' : drv.voz, force: true });
      setTimeout(() => this.audio.say('izan_robo', null, { force: true }), 2600);
      this.enterCar(car);
      this.hud.notify('Calle', 'Coche robado: ' + spec.name, 2500);
    }
  }

  // ---- prueba de rendimiento (?bench): recorrido fijo de cámara y medida de FPS
  private bench: { t: number; frames: number[]; done: boolean; calls: number; tris: number; n: number; maxCpu: number } | null = params.has('bench') ? { t: 0, frames: [], done: false, calls: 0, tris: 0, n: 0, maxCpu: 0 } : null;
  private static BENCH_PATH: [number, number, number][] = [
    [1250, -830, 3.5], [1450, -1420, 3.5], [1150, -1520, 35], [700, -1400, 25], [560, -1350, 3], [1300, -900, 4], [2380, -900, 5], [2450, -1250, 5],
  ];
  private benchStep(dt: number) {
    const b = this.bench!;
    if (b.done) return;
    const total = 40;
    b.t += dt;
    if (b.t > 2) { b.frames.push(this.rawDt * 1000); b.calls += this.renderer.stats.calls; b.tris += this.renderer.stats.tris; b.n++; b.maxCpu = Math.max(b.maxCpu, this.lastCpu); } // ignorar los 2 primeros segundos
    const P = Game.BENCH_PATH;
    const f = Math.min(b.t / total, 0.9999) * (P.length - 1);
    const i = Math.floor(f), k = f - i;
    const a = P[i], c = P[i + 1];
    const x = a[0] + (c[0] - a[0]) * k, z = a[1] + (c[1] - a[1]) * k, y = a[2] + (c[2] - a[2]) * k;
    const yaw = Math.atan2(c[0] - a[0], c[1] - a[1]);
    if (!this.rig.free) this.rig.free = { pos: new THREE.Vector3(), yaw, pitch: 0 };
    this.rig.free.pos.set(x, y, z);
    this.rig.free.yaw += Math.atan2(Math.sin(yaw - this.rig.free.yaw), Math.cos(yaw - this.rig.free.yaw)) * Math.min(1, dt * 1.5);
    this.rig.free.pitch = y > 10 ? -0.45 : -0.03;
    if (b.t >= total) {
      b.done = true;
      const ms = b.frames.slice().sort((p, q) => p - q);
      const avg = ms.reduce((p, q) => p + q, 0) / ms.length;
      const p99 = ms[Math.floor(ms.length * 0.99)] ?? avg;
      const gl = this.renderer.renderer.getContext() as WebGL2RenderingContext;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'desconocida';
      const txt = `BCN La Deuda · prueba de rendimiento\nPreset: ${this.preset.name} · Resolución: ${innerWidth}x${innerHeight} x${devicePixelRatio}\nGPU: ${gpu}\nFPS medio: ${(1000 / avg).toFixed(1)} · 1% más bajo: ${(1000 / p99).toFixed(1)} FPS · resolución final: ${Math.round(this.renderer.scale * 100)} %\nFotogramas: ${ms.length} · lógica media: ${this.cpuMs.toFixed(1)} ms (peor: ${b.maxCpu.toFixed(0)} ms) · llamadas medias: ${Math.round(b.calls / Math.max(1, b.n))} · triángulos medios: ${(b.tris / Math.max(1, b.n) / 1e6).toFixed(2)} M`;
      const el = document.createElement('pre');
      el.className = 'bench-result';
      el.textContent = txt + '\n\n(Copia este texto y pégaselo a Claude)';
      document.body.appendChild(el);
      console.info(txt);
      (window as unknown as { __bench: string }).__bench = txt;
    }
  }

  cpuMs = 0;
  lastCpu = 0;
  step(dtReal: number) {
    const tStart = performance.now();
    const inp = this.input;
    inp.poll(dtReal);
    const onFoot = !this.car;
    if (inp.consume('camera')) this.rig.cycle(onFoot);
    if (inp.consume('enterExit') && !this.rig.free) this.tryEnterExit();
    const jump = inp.consume('jump') && onFoot;
    const punch = inp.consume('punch') && onFoot;
    if (inp.consume('reset') && this.car) { const r = this.world.nearestRoad(this.car.position.x, this.car.position.z); if (r) this.car.reset(r.x, LAND_Y + 1, r.z, r.heading); }
    if (inp.consume('lights') && this.car) this.car.setHeadlights(!this.car.headlightsOn);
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
    if (this.car) this.car.grip = slow ? 1.6 : 1;
    const dt = dtReal * this.timeScale;
    if (!this.frozenTime) this.clock.update(dt);
    atmo.uTime.value += dt;
    this.simTime += dt;

    if (this.bench) this.benchStep(dtReal);
    const focus = this.rig.free ? this.rig.free.pos : this.car ? this.car.position : this.player.position;
    // obstáculos para el tráfico: jugador, su coche y peatones
    const obstacles: Obstacle[] = [];
    if (this.car) obstacles.push({ x: this.car.position.x, z: this.car.position.z, r: 1 });
    else obstacles.push({ x: this.player.position.x, z: this.player.position.z, r: 0.4 });
    for (const c of this.cars) if (c !== this.car) obstacles.push({ x: c.position.x, z: c.position.z, r: 1 });
    this.peds.obstacles(obstacles);
    this.riders.obstacles(obstacles);

    // físicas a paso fijo
    this.acc += dt;
    const h = 1 / 60;
    let steps = 0;
    while (this.acc >= h && steps < 4) {
      for (const c of this.cars) c.update(h, c === this.car && !this.rig.free ? inp.actions : null);
      if (onFoot) this.player.update(h, this.rig.free ? { ...inp.actions, moveX: 0, moveY: 0 } : inp.actions, this.rig.footYaw, jump && steps === 0, punch && steps === 0);
      this.traffic.update(h, focus.x, focus.z, obstacles);
      this.physics.step(this.events);
      this.player.postStep();
      this.acc -= h; steps++;
    }
    // golpes contra coches del tráfico
    this.events.drainContactForceEvents((e) => {
      if (e.totalForceMagnitude() < 25000) return;
      const n = this.traffic.byCollider(e.collider1()) ?? this.traffic.byCollider(e.collider2());
      if (n && !n.dynamic) {
        this.traffic.crash(n);
        const rp = this.world.toRender(n.x, n.z, new THREE.Vector3(), LAND_Y + 1);
        this.audio.impact(rp, Math.min(1, e.totalForceMagnitude() / 120000));
        setTimeout(() => { this.audio.horn(rp, 0.8); this.audio.say('conductor', rp, { force: true }); }, 700);
      }
    });
    const carSpeed = this.car ? Math.abs(this.car.speed) : 0;
    const kmh = carSpeed * 3.6;
    // peatones: atropellos y huidas
    const cv = this.car ? this.car.body.linvel() : null;
    const carInfo = this.car && cv ? { x: this.car.position.x, z: this.car.position.z, vx: cv.x, vz: cv.z, speed: carSpeed } : null;
    this.peds.update(dt, focus.x, focus.z, carInfo);
    this.riders.update(dt, focus.x, focus.z, obstacles, carInfo);
    if (this.car) {
      if (!slow) this.special = Math.min(1, this.special + dtReal * (kmh > 80 ? 0.012 : 0) + (inp.actions.handbrake && kmh > 40 ? dtReal * 0.03 : 0));
      if (this.car.lastImpact > 0.1) { this.rig.addShake(this.car.lastImpact); inp.rumble(this.car.lastImpact, this.car.lastImpact, 200); this.audio.impact(null, this.car.lastImpact); }
      if (inp.consume('horn')) this.audio.horn(null, 0.5);
      if (this.car.position.y < -2) { const r = this.world.nearestRoad(this.car.position.x, this.car.position.z); if (r) this.car.reset(r.x, LAND_Y + 1, r.z, r.heading); }
    } else if (this.player.position.y < -3) {
      const r = this.world.nearestRoad(this.player.position.x, this.player.position.z);
      if (r) this.player.teleport(r.x, LAND_Y + 0.5, r.z);
    }

    // mundo y origen flotante
    this.world.updateOrigin(focus.x, focus.z);
    this.world.update(focus.x, focus.z, 2);
    if (this.car) this.rig.update(dtReal, this.car, inp.actions, inp.cinematicHeld);
    else this.rig.updateFoot(dtReal, this.player, inp.actions, this.player.collider);
    for (const c of this.cars) c.sync(c.position, dt);
    this.player.sync(dt);
    this.world.toRender(this.rig.pos.x, this.rig.pos.z, this.camera.position, this.rig.pos.y);
    const look = this.world.toRender(this.rig.look.x, this.rig.look.z, new THREE.Vector3(), this.rig.look.y);
    this.camera.lookAt(look);
    this.updateLight(dtReal);
    this.sky.update(this.camera.position, 1 - atmo.uNight.value * 0.8);
    this.water.update(this.camera.position, this.world.origin, new THREE.Vector2(this.world.manifest.grid.x0 - this.world.origin.x, this.world.manifest.grid.z0 - this.world.origin.y));
    // faros del coche del jugador
    let yaw = this.player.heading;
    if (this.car) {
      const rp = this.world.toRender(this.car.position.x, this.car.position.z, new THREE.Vector3(), this.car.position.y);
      const fwd = this.car.forward(new THREE.Vector3());
      this.headlight.position.copy(rp).addScaledVector(fwd, 2.2).setY(rp.y + 0.7);
      this.headlight.target.position.copy(rp).addScaledVector(fwd, 20).setY(rp.y - 1);
      this.headlight.intensity = this.car.headlightsOn ? 60 : 0;
      yaw = Math.atan2(fwd.x, fwd.z);
    } else this.headlight.intensity = 0;

    this.hud.update(dtReal, this.rawDt, {
      money: this.money, clock: this.clock.label(), kmh, special: this.special, specialActive: slow, inCar: !!this.car,
      info: this.hud.dev ? `${this.preset.name} · lógica ${this.cpuMs.toFixed(1)} ms · ${this.renderer.stats.calls} llamadas · res ${Math.round(this.renderer.scale * 100)}% · ${(this.renderer.stats.tris / 1e6).toFixed(2)} M tri · chunks ${this.world.loadedCount} · tráfico ${this.traffic.cars.length} · peatones ${this.peds.peds.length} · motos ${this.riders.list.length} · x ${focus.x.toFixed(0)} z ${focus.z.toFixed(0)}` : undefined,
    });
    this.hud.minimap.draw(focus.x, focus.z, this.rig.yaw, yaw);
    // sonido
    this.seaTimer -= dtReal;
    if (this.seaTimer <= 0) { this.seaTimer = 0.5; this.seaDist = this.world.seaDistance(focus.x, focus.z); }
    let slip = 0;
    if (this.car && cv) {
      const f = this.car.forward(new THREE.Vector3());
      const lat = Math.abs(cv.x * f.z - cv.z * f.x);
      slip = THREE.MathUtils.clamp((lat - 2.5) / 6, 0, 1) + (inp.actions.handbrake && kmh > 25 ? 0.5 : 0);
    }
    let nearTraffic = 0;
    for (const n of this.traffic.cars) if ((n.x - focus.x) ** 2 + (n.z - focus.z) ** 2 < 6400) nearTraffic++;
    this.audio.update(dtReal, {
      camPos: this.camera.position, camFwd: this.camera.getWorldDirection(new THREE.Vector3()),
      car: this.car ? { kmh, throttle: inp.actions.throttle, slip } : null,
      walking: this.car ? 0 : this.player.speed, traffic: nearTraffic, seaDist: this.seaDist,
      night: atmo.uNight.value, slowmo: 1 - (this.timeScale - 0.4) / 0.6,
    });
    // voces de ambiente: turistas cerca y vendedores en la playa
    this.ambientTimer -= dtReal; this.vendorTimer -= dtReal;
    if (!this.car && this.ambientTimer <= 0) {
      this.ambientTimer = 12 + Math.random() * 10;
      const t = this.peds.peds.find((q) => q.tourist && q.state === 'walk' && (q.x - focus.x) ** 2 + (q.z - focus.z) ** 2 < 36);
      if (t) this.audio.say('turista_ambiente', this.world.toRender(t.x, t.z, new THREE.Vector3(), LAND_Y + 1.6));
    }
    if (this.vendorTimer <= 0) {
      this.vendorTimer = 25 + Math.random() * 20;
      if (this.world.surfaceAt(focus.x, focus.z) === 2 || this.seaDist < 60 && atmo.uNight.value < 0.5) this.audio.say('vendedor', this.world.toRender(focus.x + 6, focus.z + 4, new THREE.Vector3(), LAND_Y + 1.6), { who: 'Vendedor' });
    }
    this.lastCpu = performance.now() - tStart;
    this.cpuMs = this.cpuMs * 0.9 + this.lastCpu * 0.1; // lógica (sin el render)
    this.renderer.adapt(this.rawDt);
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
    for (const c of this.cars) if (!c.headlightsOn && night > 0.6) c.setHeadlights(true);
    this.traffic?.setNight(night);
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
