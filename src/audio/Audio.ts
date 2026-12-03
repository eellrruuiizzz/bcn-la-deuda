// Sonido del juego con Web Audio (sin archivos salvo las voces): motor sintetizado por revoluciones,
// chirrido de ruedas, viento, bocinas, golpes, pasos, ambiente de ciudad, olas y voces con subtítulos.
import * as THREE from 'three';

interface VoiceEntry { id: string; voz: string; texto: string; original?: string }

export class GameAudio {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private voiceBus!: GainNode;
  private amb!: GainNode;
  private noise!: AudioBuffer;
  // motor del coche del jugador
  private eng: { osc1: OscillatorNode; osc2: OscillatorNode; filt: BiquadFilterNode; gain: GainNode; screech: GainNode; screechF: BiquadFilterNode; wind: GainNode } | null = null;
  private cityRumble!: GainNode;
  private waves!: GainNode;
  private wavesLfo = 0;
  private birds = 0;
  private index: Record<string, VoiceEntry[]> = {};
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private lastVoice = 0;
  private stepPhase = 0;
  onSubtitle: ((who: string, text: string, ms: number) => void) | null = null;
  readonly listenerPos = new THREE.Vector3();
  private listenerFwd = new THREE.Vector3();
  muted = false;

  /** Debe llamarse tras un gesto del usuario (botón Jugar). */
  async start() {
    if (this.ctx) return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    if (ctx.state === 'suspended') {
      const resume = () => { void ctx.resume(); removeEventListener('keydown', resume); removeEventListener('pointerdown', resume); };
      addEventListener('keydown', resume); addEventListener('pointerdown', resume);
    }
    this.master = ctx.createGain(); this.master.gain.value = 0.8; this.master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.connect(this.master);
    this.sfx = ctx.createGain(); this.sfx.connect(comp);
    this.voiceBus = ctx.createGain(); this.voiceBus.gain.value = 1.1; this.voiceBus.connect(comp);
    this.amb = ctx.createGain(); this.amb.gain.value = 0.5; this.amb.connect(comp);
    // ruido rosa reutilizable
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048; d[i] = (b0 + b1 + b2 + w * 0.02) * 0.9; }
    // ambiente: rumor de ciudad (tráfico lejano) y olas
    this.cityRumble = this.loopNoise(260, 'lowpass', 0);
    this.waves = this.loopNoise(900, 'lowpass', 0);
    try { this.index = await (await fetch(`${import.meta.env.BASE_URL}audio/voz/index.json`)).json(); } catch { /* sin voces */ }
  }

  private loopNoise(freq: number, type: BiquadFilterType, vol: number, dest: AudioNode = this.amb): GainNode {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(dest);
    src.start();
    return g;
  }

  private startEngine() {
    const ctx = this.ctx!;
    const osc1 = ctx.createOscillator(); osc1.type = 'sawtooth';
    const osc2 = ctx.createOscillator(); osc2.type = 'square';
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = 4;
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 2.5); }
    shaper.curve = curve;
    const gain = ctx.createGain(); gain.gain.value = 0;
    const g2 = ctx.createGain(); g2.gain.value = 0.35;
    osc1.connect(filt); osc2.connect(g2).connect(filt);
    filt.connect(shaper).connect(gain).connect(this.sfx);
    osc1.start(); osc2.start();
    const screechF = ctx.createBiquadFilter(); screechF.type = 'bandpass'; screechF.frequency.value = 2200; screechF.Q.value = 6;
    const screech = ctx.createGain(); screech.gain.value = 0;
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true; src.playbackRate.value = 2.5;
    src.connect(screechF).connect(screech).connect(this.sfx); src.start();
    const wind = this.loopNoise(500, 'bandpass', 0, this.sfx);
    this.eng = { osc1, osc2, filt, gain, screech, screechF, wind };
  }

  /** Actualizar cada fotograma. */
  update(dt: number, s: {
    camPos: THREE.Vector3; camFwd: THREE.Vector3;
    car: { kmh: number; throttle: number; slip: number; gear?: number } | null;
    walking: number; // velocidad a pie (m/s)
    traffic: number; // coches cercanos
    seaDist: number; // metros al mar
    night: number; slowmo: number;
  }) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    this.listenerPos.copy(s.camPos); this.listenerFwd.copy(s.camFwd);
    const L = ctx.listener;
    if (L.positionX) {
      L.positionX.setTargetAtTime(s.camPos.x, t, 0.02); L.positionY.setTargetAtTime(s.camPos.y, t, 0.02); L.positionZ.setTargetAtTime(s.camPos.z, t, 0.02);
      L.forwardX.setTargetAtTime(s.camFwd.x, t, 0.02); L.forwardY.setTargetAtTime(s.camFwd.y, t, 0.02); L.forwardZ.setTargetAtTime(s.camFwd.z, t, 0.02);
    }
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.8, t, 0.1);
    // motor: marchas simuladas para que suba y baje de vueltas
    if (s.car) {
      if (!this.eng) this.startEngine();
      const e = this.eng!;
      const kmh = Math.abs(s.car.kmh);
      const gears = [0, 30, 55, 85, 120, 165, 260];
      let g = 1; while (g < gears.length - 1 && kmh > gears[g]) g++;
      const lo = gears[g - 1], hi = gears[g];
      const rpm = 0.18 + 0.82 * Math.min(1, (kmh - lo) / (hi - lo)) * (0.6 + 0.4 * s.car.throttle);
      const base = 38 + rpm * 150;
      e.osc1.frequency.setTargetAtTime(base, t, 0.05);
      e.osc2.frequency.setTargetAtTime(base * 0.5, t, 0.05);
      e.filt.frequency.setTargetAtTime(300 + rpm * 1800 + s.car.throttle * 900, t, 0.05);
      e.gain.gain.setTargetAtTime(0.06 + s.car.throttle * 0.09 + rpm * 0.03, t, 0.05);
      e.screech.gain.setTargetAtTime(Math.min(0.25, s.car.slip * 0.3), t, 0.05);
      e.wind.gain.setTargetAtTime(Math.min(0.25, (kmh / 200) ** 2 * 0.3), t, 0.1);
    } else if (this.eng) {
      this.eng.gain.gain.setTargetAtTime(0, t, 0.1);
      this.eng.screech.gain.setTargetAtTime(0, t, 0.05);
      this.eng.wind.gain.setTargetAtTime(0, t, 0.1);
    }
    // pasos
    if (s.walking > 0.3) {
      this.stepPhase += dt * (s.walking > 4 ? 3.2 : 1.9);
      if (this.stepPhase >= 1) { this.stepPhase -= 1; this.click(s.walking > 4 ? 0.12 : 0.07, 1200 + Math.random() * 400); }
    }
    // ambiente
    this.cityRumble.gain.setTargetAtTime(Math.min(0.5, 0.12 + s.traffic * 0.02) * (1 - s.night * 0.4), t, 0.5);
    this.wavesLfo += dt * 0.35;
    const wv = Math.max(0, 1 - s.seaDist / 160) * (0.35 + 0.25 * Math.sin(this.wavesLfo) ** 2);
    this.waves.gain.setTargetAtTime(wv, t, 0.3);
    // pájaros de día
    this.birds -= dt;
    if (this.birds <= 0 && s.night < 0.3) { this.birds = 2 + Math.random() * 6; this.chirp(); }
    this.sfx.gain.setTargetAtTime(1 - s.slowmo * 0.5, t, 0.1);
  }

  private panner(pos: THREE.Vector3, refDist = 6): PannerNode {
    const p = this.ctx!.createPanner();
    p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = refDist; p.maxDistance = 400; p.rolloffFactor = 1.2;
    p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
    p.connect(this.sfx);
    return p;
  }

  private click(vol: number, freq: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.playbackRate.value = 3;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.5;
    const g = ctx.createGain(); const t = ctx.currentTime;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    src.connect(f).connect(g).connect(this.sfx);
    src.start(t, Math.random()); src.stop(t + 0.1);
  }

  private chirp() {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    for (let k = 0; k < 2 + Math.floor(Math.random() * 3); k++) {
      const o = ctx.createOscillator(); o.type = 'sine';
      const g = ctx.createGain();
      const t0 = t + k * 0.13, f0 = 3200 + Math.random() * 1500;
      o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f0 * 1.4, t0 + 0.07);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.025, t0 + 0.02); g.gain.linearRampToValueAtTime(0, t0 + 0.09);
      o.connect(g).connect(this.amb); o.start(t0); o.stop(t0 + 0.1);
    }
  }

  /** Bocina (pos = null: la del jugador). */
  horn(pos: THREE.Vector3 | null, dur = 0.45, pitch = 1) {
    const ctx = this.ctx; if (!ctx) return;
    const t = ctx.currentTime;
    const dest = pos ? this.panner(pos, 10) : this.sfx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.18, t + 0.02); g.gain.setValueAtTime(0.18, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.05);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200;
    f.connect(g).connect(dest);
    for (const fr of [415 * pitch, 520 * pitch]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = fr; o.connect(f); o.start(t); o.stop(t + dur + 0.1); }
  }

  /** Golpe metálico (choques). */
  impact(pos: THREE.Vector3 | null, strength: number) {
    const ctx = this.ctx; if (!ctx) return;
    const t = ctx.currentTime;
    const dest = pos ? this.panner(pos, 8) : this.sfx;
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.playbackRate.value = 1.5;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900 + strength * 2500;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.5 * Math.min(1, strength + 0.2), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    src.connect(f).connect(g).connect(dest); src.start(t, Math.random()); src.stop(t + 0.6);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(35, t + 0.25);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.6 * strength, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g2).connect(dest); o.start(t); o.stop(t + 0.35);
  }

  /** Puñetazo. */
  punch(pos: THREE.Vector3) { this.impact(pos, 0.15); }

  /** Vibración del móvil. */
  buzz() {
    const ctx = this.ctx; if (!ctx) return;
    const t = ctx.currentTime;
    for (let k = 0; k < 2; k++) {
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 160;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.05, t + k * 0.25); g.gain.setValueAtTime(0, t + k * 0.25 + 0.15);
      o.connect(g).connect(this.sfx); o.start(t + k * 0.25); o.stop(t + k * 0.25 + 0.16);
    }
  }

  /** Frase hablada de un grupo (lines.json) en una posición del mundo de render. */
  say(group: string, pos: THREE.Vector3 | null, opts: { voz?: string; who?: string; force?: boolean } = {}) {
    const ctx = this.ctx; if (!ctx) return;
    const now = ctx.currentTime;
    if (!opts.force && now - this.lastVoice < 1.6) return;
    let list = this.index[group];
    if (!list?.length) return;
    if (opts.voz) { const f = list.filter((e) => e.voz === opts.voz); if (f.length) list = f; }
    const e = list[Math.floor(Math.random() * list.length)];
    if (pos && pos.distanceTo(this.listenerPos) > 45) return;
    this.lastVoice = now;
    let p = this.buffers.get(e.id);
    if (!p) { p = fetch(`${import.meta.env.BASE_URL}audio/voz/${e.id}.ogg`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)); this.buffers.set(e.id, p); }
    p.then((buf) => {
      const src = ctx.createBufferSource(); src.buffer = buf;
      src.playbackRate.value = 0.96 + Math.random() * 0.08;
      if (pos) src.connect(this.panner(pos, 4)); else src.connect(this.voiceBus);
      src.start();
      const who = opts.who ?? (e.voz === 'turista' ? 'Turista' : e.voz === 'izan' ? 'Izan' : '');
      this.onSubtitle?.(who, e.texto, buf.duration * 1000 + 600);
    }).catch(() => {});
  }
}
