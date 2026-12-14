// input.js — keyboard and click handling. One job: turn input into game actions.
export function attachInput(state, sound, ui, restart) {
  const act = (fn, cue) => { const before = state.turn; fn(); if (cue && state.turn !== before) cue(); };
  window.addEventListener('keydown', (e) => {
    const k = e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k)) e.preventDefault();
    sound.ensure();
    if (state.screen === 'title') {
      if (/^\d$/.test(k)) { ui.seedEntry = (ui.seedEntry + k).slice(-9); state.reset(Number(ui.seedEntry) || 7, 'title'); }
      else if (k === 'Backspace') { ui.seedEntry = ui.seedEntry.slice(0, -1); state.reset(Number(ui.seedEntry) || 7, 'title'); }
      else if (k === 'Enter' || k === ' ') { state.reset(state.seed, 'playing'); sound.startWind(); sound.horn(); }
      return;
    }
    if (state.screen === 'end') {
      if (k === 'Enter' || k.toLowerCase() === 'n') restart();
      return;
    }
    if (k.toLowerCase() === 'm') { const m = sound.toggleMute(); state.say(m ? 'Sound muted.' : 'Sound on. Wind returns.'); if (!m) sound.startWind(); return; }
    if (k.toLowerCase() === 'p') { state.screen = state.screen === 'pause' ? 'playing' : 'pause'; return; }
    if (k.toLowerCase() === 'h') { state.screen = state.screen === 'help' ? 'playing' : 'help'; return; }
    if (state.screen === 'pause' || state.screen === 'help') { if (k === 'Enter') state.screen = 'playing'; return; }
    if (k.toLowerCase() === 'n') { restart(); return; }
    if (state.encounter && ['1', '2', '3'].includes(k)) {
      const hpBefore = state.hp;
      state.choose(Number(k) - 1);
      if (state.hp < hpBefore) sound.hit(); else sound.pickup();
      if (state.screen === 'end') (state.outcome === 'victory' ? sound.victory() : sound.death());
      return;
    }
    const moves = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1],
      ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
    const mv = moves[k] || moves[k.toLowerCase()];
    if (mv) { act(() => state.move(mv[0], mv[1]), () => sound.step()); return; }
    switch (k.toLowerCase()) {
      case 'c': act(() => state.soundHorn(), () => sound.horn()); break;
      case 'e': act(() => state.interact(), () => sound.chime()); break;
      case 'g': act(() => state.pickup(), () => sound.pickup()); break;
      case 'r': act(() => state.rest(), () => sound.chime()); break;
    }
    if (state.screen === 'end') (state.outcome === 'victory' ? sound.victory() : sound.death());
  });
  // Click: encounter cards choose; title/end advance; map click steps toward tile.
  window.addEventListener('click', (e) => {
    sound.ensure();
    const canvas = document.getElementById('game');
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (1280 / rect.width);
    const y = (e.clientY - rect.top) * (720 / rect.height);
    if (state.screen === 'title') { state.reset(state.seed, 'playing'); sound.startWind(); return; }
    if (state.screen === 'end') { restart(); return; }
    if (state.encounter && y > 540 && y < 620) {
      const i = Math.floor((x - 264) / 252);
      if (i >= 0 && i < 3) state.choose(i);
      return;
    }
    if (state.screen === 'playing' && x > 260 && x < 1020 && y > 64 && y < 464) {
      const tx = Math.floor((x - 260) / 20), ty = Math.floor((y - 64) / 20);
      const dx = Math.sign(tx - state.player.x), dy = Math.sign(ty - state.player.y);
      if (Math.abs(tx - state.player.x) >= Math.abs(ty - state.player.y) && dx) state.move(dx, 0);
      else if (dy) state.move(0, dy);
      sound.step();
    }
  });
}
