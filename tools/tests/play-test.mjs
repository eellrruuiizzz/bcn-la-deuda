// Prueba jugable automática: andar, subir al coche, conducir, bajar, robar un coche del tráfico.
// Uso: node tools/tests/play-test.mjs [url]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const url = process.argv[2] ?? 'http://localhost:5173/';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await p.goto(url + '?auto&dev&hora=12&preset=bajo&paso=fijo');
await p.waitForFunction(() => document.getElementById('menu')?.classList.contains('hidden'), null, { timeout: 120000 });
await p.waitForTimeout(2000);
const st = () => p.evaluate(() => { const g = window.__game; const q = g.player.position; return { fps: document.querySelector('.fps')?.textContent?.split(' ')[0], cpu: +g.cpuMs.toFixed(1), hora: g.clock.label(), foot: !g.car, x: +q.x.toFixed(1), z: +q.z.toFixed(1), kmh: g.car ? +(g.car.speed * 3.6).toFixed(0) : 0, cars: g.cars.length, traffic: g.traffic.cars.length }; });
const sim = () => p.evaluate(() => window.__game.simTime);
const waitSim = async (secs) => { const t0 = await sim(); while ((await sim()) - t0 < secs) await p.waitForTimeout(100); };
// mantiene una tecla durante `ms` milisegundos de TIEMPO DE JUEGO
const hold = async (key, ms) => { await p.keyboard.down(key); await waitSim(ms / 1000); await p.keyboard.up(key); };
const s0 = await st(); console.log('inicio', s0);
await hold('KeyW', 2500);
const s1 = await st(); console.log('tras andar', s1, 'distancia', Math.hypot(s1.x - s0.x, s1.z - s0.z).toFixed(1));
await hold('ShiftLeft', 10); await p.keyboard.down('ShiftLeft'); await hold('KeyW', 1500); await p.keyboard.up('ShiftLeft');
const s2 = await st(); console.log('tras correr', s2, 'distancia', Math.hypot(s2.x - s1.x, s2.z - s1.z).toFixed(1));
// volver al coche aparcado
await p.evaluate(() => { const g = window.__game; const c = g.cars[0]; g.player.teleport(c.position.x + 2.5, 2.05, c.position.z); });
await waitSim(0.5);
await hold('KeyF', 80); await waitSim(0.5);
console.log('tras F', await st());
await hold('KeyW', 3000);
console.log('conduciendo', await st());
await hold('KeyS', 2500); await waitSim(0.8);
await hold('KeyF', 80); await waitSim(0.5);
console.log('tras bajar', await st());
// robar un coche del tráfico: teletransportarse junto al más cercano
const ok = await p.evaluate(() => { const g = window.__game; const n = g.traffic.cars[0]; if (!n) return false; g.player.teleport(n.x + 1.5, 2.05, n.z); return true; });
await hold('KeyF', 80); await waitSim(0.8);
console.log('robo', ok, await st());
console.log(errors.length ? 'ERRORES:\n' + errors.slice(0, 10).join('\n') : 'sin errores en consola');
await b.close();
