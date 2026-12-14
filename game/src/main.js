// main.js — boot, canvas scaling, frame loop. One job: wire it together.
import { GameState } from './state.js';
import { draw } from './render.js';
import { attachInput } from './input.js';
import { SoundEngine } from './audio.js';
import { stageShot } from './shots.js';
import { normalizeSeed } from './random.js';

const params = new URLSearchParams(location.search);
const seed = normalizeSeed(params.get('seed') ?? 7);
const shot = params.get('shot');
const state = new GameState(seed);
const ui = { seedEntry: '' };
if (shot) stageShot(state, shot);
else state.screen = 'title';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = new SoundEngine();
function restart() {
  const next = (state.seed * 1103515245 + 12345) % 100000;
  state.reset(next || 7, 'playing');
  sound.startWind();
}
attachInput(state, sound, ui, restart);

let frame = shot ? 42 : 0; // fixed frame in shot mode: deterministic snow/flicker
function loop() {
  if (!shot) {
    frame++;
    if (state.flash > 0) state.flash--;
    if (state.shake > 0) state.shake--;
  }
  draw(ctx, state, frame, ui);
  requestAnimationFrame(loop);
}
loop();
// Exposed for headless play-tests.
window.__mountain = { state, stageShot };
