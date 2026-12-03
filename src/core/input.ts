// Entrada unificada: teclado + ratón + mando de PS4 (Gamepad API, mapeo estándar).
export interface Actions {
  moveX: number; moveY: number; // joystick izquierdo / WASD
  camX: number; camY: number; // joystick derecho / ratón (delta)
  throttle: number; brake: number;
  handbrake: boolean;
  nitro: boolean;
  lookBack: boolean;
  horn: boolean;
  sprint: boolean;
}

// Índices del mapeo estándar de un DualShock 4
export const PS = { cross: 0, circle: 1, square: 2, triangle: 3, L1: 4, R1: 5, L2: 6, R2: 7, share: 8, options: 9, L3: 10, R3: 11, up: 12, down: 13, left: 14, right: 15, ps: 16, touchpad: 17 } as const;

type Edge = 'camera' | 'cinematic' | 'enterExit' | 'special' | 'pause' | 'phone' | 'radioNext' | 'lights' | 'reset' | 'debug' | 'jump' | 'punch' | 'horn';

export class Input {
  readonly keys = new Set<string>();
  private pressed = new Set<Edge>();
  private mouseDX = 0;
  private mouseDY = 0;
  private prevButtons: boolean[] = [];
  private touchpadHeld = 0;
  gamepadConnected = false;
  pointerLocked = false;
  actions: Actions = { moveX: 0, moveY: 0, camX: 0, camY: 0, throttle: 0, brake: 0, handbrake: false, nitro: false, lookBack: false, horn: false, sprint: false };
  cinematicHeld = false;

  constructor(canvas: HTMLCanvasElement) {
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      const map: Record<string, Edge> = { KeyV: 'camera', KeyF: 'enterExit', KeyM: 'phone', Escape: 'pause', KeyR: 'reset', KeyL: 'lights', Period: 'radioNext', F3: 'debug', Space: 'jump', KeyH: 'horn' };
      if (map[e.code]) this.pressed.add(map[e.code]);
      if (e.code === 'KeyQ' && this.keys.has('KeyE') || e.code === 'KeyE' && this.keys.has('KeyQ')) this.pressed.add('special');
      if (e.code === 'F3') e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousedown', (e) => { if (!this.pointerLocked) canvas.requestPointerLock?.(); else if (e.button === 0) this.pressed.add('punch'); });
    document.addEventListener('pointerlockchange', () => { this.pointerLocked = document.pointerLockElement === canvas; });
    addEventListener('mousemove', (e) => { if (this.pointerLocked) { this.mouseDX += e.movementX; this.mouseDY += e.movementY; } });
    addEventListener('gamepadconnected', () => { this.gamepadConnected = true; });
    addEventListener('gamepaddisconnected', () => { this.gamepadConnected = navigator.getGamepads().some(Boolean); });
  }

  /** Lee los dispositivos. Llamar una vez por frame. */
  poll(dt: number) {
    const k = (c: string) => this.keys.has(c);
    const a = this.actions;
    let mx = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0);
    let my = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0);
    let throttle = k('KeyW') || k('ArrowUp') ? 1 : 0;
    let brake = k('KeyS') || k('ArrowDown') ? 1 : 0;
    let camX = this.mouseDX * 0.0025, camY = this.mouseDY * 0.0025;
    let handbrake = k('Space'), nitro = k('ShiftLeft') || k('ShiftRight'), lookBack = k('KeyC'), horn = k('KeyH');
    let sprint = nitro;
    this.mouseDX = this.mouseDY = 0;

    const pad = [...navigator.getGamepads()].find((p) => p && p.connected);
    if (pad) {
      this.gamepadConnected = true;
      const dz = (v: number) => (Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88);
      const b = (i: number) => !!pad.buttons[i]?.pressed;
      const v = (i: number) => pad.buttons[i]?.value ?? 0;
      const edge = (i: number) => b(i) && !this.prevButtons[i];
      if (Math.abs(dz(pad.axes[0])) > 0) mx = dz(pad.axes[0]);
      if (Math.abs(dz(pad.axes[1])) > 0) my = -dz(pad.axes[1]);
      camX += dz(pad.axes[2] ?? 0) * 2.6 * dt;
      camY += dz(pad.axes[3] ?? 0) * 1.8 * dt;
      throttle = Math.max(throttle, v(PS.R2));
      brake = Math.max(brake, v(PS.L2));
      handbrake ||= b(PS.cross);
      sprint ||= b(PS.cross);
      if (edge(PS.square)) this.pressed.add('jump');
      if (edge(PS.circle)) { this.pressed.add('punch'); this.pressed.add('horn'); }
      nitro ||= b(PS.L1);
      lookBack ||= b(PS.square);
      horn ||= b(PS.circle);
      if (edge(PS.triangle)) this.pressed.add('enterExit');
      if (edge(PS.options)) this.pressed.add('pause');
      if (edge(PS.up)) this.pressed.add('phone');
      if (edge(PS.left) || edge(PS.right)) this.pressed.add('radioNext');
      if (edge(PS.down)) this.pressed.add('lights');
      if ((edge(PS.L3) && b(PS.R3)) || (edge(PS.R3) && b(PS.L3))) this.pressed.add('special');
      // touchpad: pulsar = cambiar cámara, mantener = cinemática
      if (b(PS.touchpad)) { this.touchpadHeld += dt; this.cinematicHeld = this.touchpadHeld > 0.35; }
      else { if (this.touchpadHeld > 0 && this.touchpadHeld <= 0.35) this.pressed.add('camera'); this.touchpadHeld = 0; this.cinematicHeld = false; }
      this.prevButtons = pad.buttons.map((x) => x.pressed);
    }
    Object.assign(a, { moveX: mx, moveY: my, camX, camY, throttle, brake, handbrake, nitro, lookBack, horn, sprint });
  }

  consume(e: Edge): boolean {
    const had = this.pressed.has(e);
    this.pressed.delete(e);
    return had;
  }

  endFrame() { this.pressed.clear(); }

  rumble(strong: number, weak: number, ms: number) {
    const pad = [...navigator.getGamepads()].find((p) => p && p.connected) as (Gamepad & { vibrationActuator?: { playEffect: (t: string, o: object) => Promise<unknown> } }) | undefined;
    pad?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {});
  }
}
