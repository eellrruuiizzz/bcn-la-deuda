// Punto de entrada: menú mínimo (Jugar y a la calle en menos de 10 segundos).
import { Game } from './core/Game';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const play = document.getElementById('play') as HTMLButtonElement;
const bar = document.querySelector('#progress div') as HTMLElement;
const menu = document.getElementById('menu')!;
const game = new Game(canvas);
(window as unknown as { __game: Game }).__game = game;

game.load((f, label) => { bar.style.width = `${Math.round(f * 100)}%`; play.textContent = label; })
  .then(() => {
    play.disabled = false;
    play.textContent = 'Jugar';
    const go = () => { menu.classList.add('hidden'); canvas.requestPointerLock?.(); void game.audio.start(); game.start(); };
    play.onclick = go;
    if (new URLSearchParams(location.search).has('auto')) { void game.audio.start(); menu.classList.add('hidden'); game.start(); }
    addEventListener('keydown', (e) => { if (e.code === 'Enter' && !menu.classList.contains('hidden')) go(); });
  })
  .catch((e) => { console.error(e); play.textContent = 'Error: ' + (e as Error).message; });
