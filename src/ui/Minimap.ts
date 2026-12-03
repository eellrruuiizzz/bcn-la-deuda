// Minimapa circular tipo GTA, generado a partir de los datos reales (calles y costa).
import type { World } from '../world/World';

const SCALE = 0.55; // px por metro en el lienzo base

export class Minimap {
  readonly el: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private base: HTMLCanvasElement;
  private x0: number; private z0: number;
  zoom = 1.6;

  constructor(world: World, size = 200) {
    this.el = document.createElement('canvas');
    this.el.className = 'minimap';
    this.el.width = this.el.height = size * 2; // retina
    this.ctx = this.el.getContext('2d')!;
    const g = world.manifest.grid;
    this.x0 = g.x0; this.z0 = g.z0;
    const W = Math.ceil((g.nx - 1) * g.res * SCALE), H = Math.ceil((g.nz - 1) * g.res * SCALE);
    this.base = document.createElement('canvas');
    this.base.width = W; this.base.height = H;
    const b = this.base.getContext('2d')!;
    // tierra y mar desde la rejilla
    const img = b.createImageData(g.nx, g.nz);
    for (let i = 0; i < g.nx * g.nz; i++) {
      const m = world.mask[i];
      const c = m === 0 ? [28, 52, 72] : m === 2 ? [118, 108, 84] : [52, 56, 60];
      img.data.set([...c, 255], i * 4);
    }
    const tmp = document.createElement('canvas'); tmp.width = g.nx; tmp.height = g.nz;
    tmp.getContext('2d')!.putImageData(img, 0, 0);
    b.imageSmoothingEnabled = true;
    b.drawImage(tmp, 0, 0, W, H);
    b.lineCap = b.lineJoin = 'round';
    const sorted = world.roadsForMap.filter((r) => r.k <= 7).sort((a, c) => c.k - a.k);
    for (const r of sorted) {
      b.strokeStyle = r.k <= 1 ? '#c9c4b4' : r.k <= 4 ? '#9a9d9f' : r.k === 7 ? '#77706a' : '#86898b';
      b.lineWidth = Math.max(1, r.w * SCALE * (r.k <= 4 ? 1.1 : 0.7));
      b.beginPath();
      for (let i = 0; i < r.p.length; i += 2) {
        const x = (r.p[i] - this.x0) * SCALE, y = (r.p[i + 1] - this.z0) * SCALE;
        if (i === 0) b.moveTo(x, y); else b.lineTo(x, y);
      }
      b.stroke();
    }
  }

  draw(px: number, pz: number, camYaw: number, carYaw: number, markers: { x: number; z: number; color: string }[] = []) {
    const c = this.ctx, S = this.el.width, r = S / 2;
    c.clearRect(0, 0, S, S);
    c.save();
    c.beginPath(); c.arc(r, r, r - 4, 0, Math.PI * 2); c.clip();
    c.fillStyle = '#1c3448'; c.fillRect(0, 0, S, S);
    c.translate(r, r);
    // "arriba" del minimapa = hacia donde mira la cámara. Mirar al norte (−z) es yaw = π.
    c.rotate(camYaw - Math.PI);
    const z = this.zoom;
    c.scale(z, z);
    c.drawImage(this.base, -(px - this.x0) * SCALE, -(pz - this.z0) * SCALE);
    for (const m of markers) {
      c.fillStyle = m.color;
      c.beginPath(); c.arc((m.x - px) * SCALE, (m.z - pz) * SCALE, 6 / z, 0, Math.PI * 2); c.fill();
    }
    c.restore();
    // jugador
    c.save();
    c.translate(r, r);
    c.rotate(-(carYaw - camYaw));
    c.fillStyle = '#fff'; c.strokeStyle = '#1a1a1a'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, -16); c.lineTo(11, 12); c.lineTo(0, 6); c.lineTo(-11, 12); c.closePath();
    c.stroke(); c.fill();
    c.restore();
    // norte
    const nx = r - Math.sin(camYaw) * (r - 22), ny = r + Math.cos(camYaw) * (r - 22);
    c.fillStyle = 'rgba(0,0,0,0.75)'; c.beginPath(); c.arc(nx, ny, 15, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 18px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', nx, ny + 1);
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 4;
    c.beginPath(); c.arc(r, r, r - 4, 0, Math.PI * 2); c.stroke();
  }
}
