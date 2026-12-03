// HUD: minimapa, dinero, hora, velocímetro, barra del Modo Calle, avisos del móvil y FPS (desarrollo).
import { Minimap } from './Minimap';
import type { World } from '../world/World';

export class Hud {
  readonly minimap: Minimap;
  private money: HTMLElement;
  private clock: HTMLElement;
  private speed: HTMLElement;
  private fps: HTMLElement;
  private special: HTMLElement;
  private toast: HTMLElement;
  private sub: HTMLElement;
  private subTimer = 0;
  private shownMoney = 0;
  private fpsAcc = 0; private fpsN = 0;
  dev = import.meta.env.DEV || new URLSearchParams(location.search).has('dev');

  constructor(root: HTMLElement, world: World) {
    root.innerHTML = `
      <div class="hud-tr"><div class="money">€0</div><div class="clock">00:00</div></div>
      <div class="hud-bl"><div class="special"><div></div></div></div>
      <div class="hud-br"><div class="speed"><b>0</b><span>km/h</span></div></div>
      <div class="toast"></div>
      <div class="subtitle"></div>
      <div class="fps"></div>`;
    this.minimap = new Minimap(world);
    root.querySelector('.hud-bl')!.prepend(this.minimap.el);
    this.money = root.querySelector('.money')!;
    this.clock = root.querySelector('.clock')!;
    this.speed = root.querySelector('.speed b')!;
    this.fps = root.querySelector('.fps')!;
    this.special = root.querySelector('.special div')!;
    this.toast = root.querySelector('.toast')!;
    this.sub = root.querySelector('.subtitle')!;
    if (!this.dev) this.fps.style.display = 'none';
  }

  update(dt: number, rawDt: number, s: { money: number; clock: string; kmh: number; special: number; specialActive: boolean; inCar?: boolean; info?: string }) {
    this.shownMoney += (s.money - this.shownMoney) * Math.min(1, dt * 6);
    if (Math.abs(s.money - this.shownMoney) < 1) this.shownMoney = s.money;
    this.money.textContent = '€' + Math.round(this.shownMoney).toLocaleString('es-ES');
    this.clock.textContent = s.clock;
    this.speed.textContent = String(Math.round(s.kmh));
    this.speed.parentElement!.style.display = s.inCar === false ? 'none' : '';
    this.special.style.width = `${Math.round(s.special * 100)}%`;
    this.special.parentElement!.classList.toggle('active', s.specialActive);
    this.fpsAcc += rawDt; this.fpsN++;
    if (this.fpsAcc > 0.5) { this.fps.textContent = `${Math.round(this.fpsN / this.fpsAcc)} FPS${s.info ? ' · ' + s.info : ''}`; this.fpsAcc = 0; this.fpsN = 0; }
  }

  subtitle(who: string, text: string, ms: number) {
    this.sub.innerHTML = who ? `<b>${who}:</b> ${text}` : text;
    this.sub.classList.add('show');
    clearTimeout(this.subTimer);
    this.subTimer = window.setTimeout(() => this.sub.classList.remove('show'), ms);
  }

  notify(title: string, text: string, ms = 5000) {
    this.toast.innerHTML = `<div class="from">${title}</div><div class="msg">${text}</div>`;
    this.toast.classList.add('show');
    setTimeout(() => this.toast.classList.remove('show'), ms);
  }
}
