// Capturas automáticas del juego (control de calidad visual de la GDD).
// Uso: node tools/screenshots.mjs [baseURL] [outDir] [nombre=query ...]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:5173/';
const out = process.argv[3] ?? 'capturas';
mkdirSync(out, { recursive: true });
const shots = process.argv.slice(4).map((s) => [s.slice(0, s.indexOf('=')), s.slice(s.indexOf('=') + 1)]);
if (!shots.length) shots.push(['inicio', 'auto&dev']);

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [name, query] of shots) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  const t0 = Date.now();
  await page.goto(`${base}?${query}`);
  await page.waitForFunction(() => document.getElementById('menu')?.classList.contains('hidden') || /Error/.test(document.getElementById('play')?.textContent ?? ''), null, { timeout: 180000 });
  const loadS = ((Date.now() - t0) / 1000).toFixed(1);
  await page.waitForTimeout(Number(new URLSearchParams(query).get('wait') ?? 6000));
  await page.screenshot({ path: `${out}/${name}.png` });
  const fps = await page.evaluate(() => document.querySelector('.fps')?.textContent ?? '');
  console.log(`${name}: carga ${loadS}s · ${fps}`);
  for (const e of errors.slice(0, 15)) console.log('   ', e.slice(0, 300));
  await page.close();
}
await browser.close();
