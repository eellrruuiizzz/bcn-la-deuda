// Reloj del juego: un día dura 48 minutos reales (1 minuto de juego = 2 s reales), como en GTA V.
// No hay ajuste de hora en los menús; solo se salta durmiendo (zona de pisos francos).
// La fecha es la real (calendario de Barcelona), y define la altura del sol y las horas de luz.
export const REAL_SECONDS_PER_GAME_MINUTE = 2;
export const LAT = 41.385;
export const LON = 2.173;

export class GameClock {
  /** minutos desde la medianoche del día actual del juego */
  minutes: number;
  date: Date;
  paused = false;

  constructor(startMinutes: number, date = new Date()) {
    this.minutes = startMinutes;
    this.date = date;
  }

  update(dtReal: number) {
    if (this.paused) return;
    this.minutes += dtReal / REAL_SECONDS_PER_GAME_MINUTE;
    if (this.minutes >= 1440) { this.minutes -= 1440; this.date = new Date(this.date.getTime() + 86400000); }
  }

  get hours() { return this.minutes / 60; }

  label() {
    const h = Math.floor(this.minutes / 60), m = Math.floor(this.minutes % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  /** Posición del sol para la hora local (CET/CEST) en Barcelona. Devuelve elevación y azimut en radianes (azimut desde el norte, hacia el este). */
  sun(): { elevation: number; azimuth: number } {
    return sunPosition(this.date, this.hours);
  }

  /** Hora local de la puesta de sol del día del juego. */
  sunsetHour(): number {
    let lo = 12, hi = 23;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (sunPosition(this.date, mid).elevation > 0) lo = mid; else hi = mid;
    }
    return lo;
  }
}

function isDST(d: Date) {
  // horario de verano europeo: último domingo de marzo a último domingo de octubre
  const y = d.getUTCFullYear();
  const lastSunday = (m: number) => { const t = new Date(Date.UTC(y, m + 1, 0)); return t.getUTCDate() - t.getUTCDay(); };
  const start = Date.UTC(y, 2, lastSunday(2), 1), end = Date.UTC(y, 9, lastSunday(9), 1);
  return d.getTime() >= start && d.getTime() < end;
}

export function sunPosition(date: Date, localHours: number) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const doy = Math.floor((date.getTime() - start) / 86400000);
  const g = (2 * Math.PI / 365) * (doy - 1 + (localHours - 12) / 24);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const tz = isDST(date) ? 2 : 1;
  const tst = localHours * 60 + eqt + 4 * LON - 60 * tz; // tiempo solar verdadero (min)
  const ha = ((tst / 4) - 180) * Math.PI / 180;
  const lat = LAT * Math.PI / 180;
  const cosZ = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha);
  const zen = Math.acos(Math.max(-1, Math.min(1, cosZ)));
  let az = Math.acos(Math.max(-1, Math.min(1, (Math.sin(lat) * Math.cos(zen) - Math.sin(decl)) / (Math.cos(lat) * Math.sin(zen)))));
  az = ha > 0 ? az + Math.PI : Math.PI - az; // desde el norte
  return { elevation: Math.PI / 2 - zen, azimuth: az };
}
