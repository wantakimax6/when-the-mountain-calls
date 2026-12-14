// render.js — every pixel on the canvas. One job: screenshot-first dense HUD.
// Layout: top bar / quest+clue left / ASCII map centre / gear+minimap right /
// encounter choices + log bottom. No dead space in any frame.
import { PALETTE as P, VIEW_W, VIEW_H, MAP_COLS, MAP_ROWS, TILES, LEGEND, CONTROLS, CREDITS_LINE, TITLE, SUBTITLE } from './config.js';
import { REGION_DEFS, directionBetween } from './regions.js';
import { clueCompass } from './quest.js';
import { GEAR_DEFS, gearDisplay, gatingFor } from './gear.js';
import { CREATURE_TYPES } from './encounters.js';

const MONO = '"DejaVu Sans Mono", "Courier New", monospace';
const SANS = '"DejaVu Sans", Arial, sans-serif';
const MAP_X = 260, MAP_Y = 64, CELL = 20;
const LEFT = { x: 8, y: 64, w: 236, h: 648 };
const RIGHT = { x: 1036, y: 64, w: 236, h: 648 };
const BOT = { x: 252, y: 472, w: 776, h: 140 };
const LOG = { x: 252, y: 620, w: 776, h: 92 };

function panel(ctx, r, title, titleColor = P.gold) {
  ctx.fillStyle = 'rgba(242,245,255,0.045)';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = 'rgba(138,143,158,0.55)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  if (title) {
    ctx.fillStyle = titleColor; ctx.font = `bold 13px ${SANS}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(title, r.x + 10, r.y + 7);
    ctx.strokeStyle = 'rgba(255,201,77,0.35)';
    ctx.beginPath(); ctx.moveTo(r.x + 10, r.y + 26); ctx.lineTo(r.x + r.w - 10, r.y + 26); ctx.stroke();
  }
}
function wrap(ctx, text, x, y, maxW, lh, color = P.text, font = `13px ${SANS}`) {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  let line = '', yy = y;
  for (const word of String(text).split(' ')) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, yy); yy += lh; line = word; }
    else line = test;
  }
  if (line) { ctx.fillText(line, x, yy); yy += lh; }
  return yy;
}
function bar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(138,143,158,0.30)'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color; ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.strokeStyle = 'rgba(242,245,255,0.5)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}
const label = (ctx, text, x, y, color = P.stone, size = 11) => {
  ctx.font = `bold ${size}px ${SANS}`; ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText(text, x, y);
};

function drawTopBar(ctx, s) {
  ctx.fillStyle = 'rgba(242,245,255,0.06)'; ctx.fillRect(0, 0, VIEW_W, 56);
  ctx.strokeStyle = 'rgba(255,201,77,0.5)'; ctx.beginPath(); ctx.moveTo(0, 55.5); ctx.lineTo(VIEW_W, 55.5); ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = `bold 19px ${MONO}`; ctx.fillStyle = P.gold; ctx.textAlign = 'left';
  ctx.fillText('▲ ' + TITLE, 12, 20);
  ctx.font = `bold 11px ${SANS}`; ctx.fillStyle = P.cyan;
  ctx.fillText(`${SUBTITLE}  ·  SEED ${s.seed}  ·  ${s.settled ? 'RETURN JOURNEY' : 'OUTWARD JOURNEY'}`, 12, 42);
  // Region + quest centre
  ctx.textAlign = 'center';
  ctx.font = `bold 21px ${SANS}`; ctx.fillStyle = P.snow;
  ctx.fillText(`REGION ${s.region.num}/9 — ${s.region.name.toUpperCase()}`, 640, 19);
  ctx.font = `bold 12.5px ${SANS}`; ctx.fillStyle = P.gold;
  ctx.fillText((s.settled ? 'QUEST SETTLED — RETURN TO BASE CAMP' : 'QUEST: ' + s.quest.name.toUpperCase()), 640, 42);
  // HP / stamina / turn right
  ctx.textAlign = 'left';
  label(ctx, 'HP', 972, 6, P.red, 11);
  ctx.font = `bold 30px ${MONO}`; ctx.fillStyle = s.hp <= 6 ? P.red : P.snow;
  ctx.fillText(String(s.hp), 972, 34);
  ctx.font = `bold 13px ${MONO}`; ctx.fillStyle = P.stone;
  ctx.fillText('/' + s.maxHp, 972 + ctx.measureText(String(s.hp)).width + 34, 38);
  bar(ctx, 1046, 12, 118, 13, s.hp / s.maxHp, s.hp <= 6 ? P.red : P.pine);
  label(ctx, 'STAMINA', 1046, 29, P.cyan, 10);
  bar(ctx, 1046, 41, 118, 9, s.stamina / s.maxStamina, P.cyan);
  label(ctx, 'TURN', 1180, 6, P.stone, 11);
  ctx.font = `bold 30px ${MONO}`; ctx.fillStyle = P.snow; ctx.fillText(String(s.turn), 1180, 34);
}

function drawLeft(ctx, s) {
  panel(ctx, LEFT, '◆ QUEST AND TRUE CLUE');
  let y = LEFT.y + 34;
  y = wrap(ctx, s.quest.name, LEFT.x + 10, y, LEFT.w - 20, 17, P.gold, `bold 15px ${SANS}`) + 2;
  label(ctx, 'THE TRUE CLUE', LEFT.x + 10, y, P.cyan); y += 15;
  y = wrap(ctx, '"' + s.quest.clue + '"', LEFT.x + 10, y, LEFT.w - 20, 16, P.text, `italic 13px ${SANS}`) + 2;
  y = wrap(ctx, clueCompass(s.quest, s.regionId, s.settled), LEFT.x + 10, y, LEFT.w - 20, 15, P.gold, `bold 12px ${SANS}`) + 4;
  label(ctx, 'OBJECTIVE', LEFT.x + 10, y, P.cyan); y += 15;
  y = wrap(ctx, s.settled ? 'Return to Base Camp (Region 1) alive. The pass has changed.' : s.quest.objective,
    LEFT.x + 10, y, LEFT.w - 20, 15, P.text, `12.5px ${SANS}`) + 4;
  // progress pips
  label(ctx, s.quest.progressLabel.toUpperCase(), LEFT.x + 10, y, P.stone); y += 16;
  for (let i = 0; i < s.quest.goal; i++) {
    ctx.font = `bold 20px ${MONO}`; ctx.fillStyle = i < s.quest.progress ? P.gold : 'rgba(138,143,158,0.5)';
    ctx.fillText(i < s.quest.progress ? '★' : '☆', LEFT.x + 10 + i * 26, y);
  }
  ctx.font = `bold 13px ${SANS}`; ctx.fillStyle = P.snow;
  ctx.fillText(`${s.quest.progress}/${s.quest.goal}`, LEFT.x + 10 + s.quest.goal * 26 + 6, y + 4);
  y += 30;
  // region danger + gear gate
  const gate = gatingFor(s.region, s.gear);
  label(ctx, 'REGION DANGER', LEFT.x + 10, y, P.red); y += 15;
  y = wrap(ctx, `${s.region.danger}. ${s.region.dangerNote}`, LEFT.x + 10, y, LEFT.w - 20, 15, P.text, `12.5px ${SANS}`) + 2;
  y = wrap(ctx, (gate.safe ? '✓ ' : '✗ ') + gate.label, LEFT.x + 10, y, LEFT.w - 20, 15,
    gate.safe ? P.pine : P.red, `bold 12.5px ${SANS}`) + 8;
  // legend
  label(ctx, 'TERRAIN LEGEND', LEFT.x + 10, y, P.cyan); y += 17;
  ctx.textBaseline = 'top';
  LEGEND.forEach(([g, name], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const lx = LEFT.x + 10 + col * 116, ly = y + row * 17;
    ctx.font = `bold 15px ${MONO}`; ctx.fillStyle = P[TILES[g]?.color || 'text'];
    ctx.fillText(g, lx, ly);
    ctx.font = `11.5px ${SANS}`; ctx.fillStyle = P.text;
    ctx.fillText(name, lx + 20, ly + 2);
  });
  y += Math.ceil(LEGEND.length / 2) * 17 + 6;
  label(ctx, 'KEYS', LEFT.x + 10, y, P.cyan); y += 16;
  ctx.font = `11.5px ${SANS}`; ctx.fillStyle = P.text;
  for (const line of ['Arrows/WASD move · C horn', 'E interact · G gear · R rest', '1/2/3 choose · P pause', 'H help · M mute · N new run']) {
    ctx.fillText(line, LEFT.x + 10, y); y += 14;
  }
  y += 6; label(ctx, 'RUN SO FAR', LEFT.x + 10, y, P.cyan); y += 16;
  ctx.font = `12px ${SANS}`; ctx.fillStyle = P.text;
  ctx.fillText(`Regions ${s.stats.visited.size}/9 · driven off ${s.stats.kills} · gear ${s.stats.gearFound}`, LEFT.x + 10, y); y += 16;
  ctx.fillText(`Horn calls ${s.stats.calls} · rests ${s.stats.rests} · score ${s.score()}`, LEFT.x + 10, y); y += 16;
  ctx.fillText(`Fight ${s.stats.choices.fight} · Lure ${s.stats.choices.lure} · Slip ${s.stats.choices.slip}`, LEFT.x + 10, y);
  ctx.font = `italic 10.5px ${SANS}`; ctx.fillStyle = P.stone;
  wrap(ctx, CREDITS_LINE, LEFT.x + 10, LEFT.y + LEFT.h - 30, LEFT.w - 20, 13, P.stone, `italic 10.5px ${SANS}`);
}

function drawRight(ctx, s) {
  panel(ctx, RIGHT, '◆ GEAR — GATES DANGER');
  let y = RIGHT.y + 34;
  for (const def of GEAR_DEFS) {
    const needed = s.region.needs.includes(def.id);
    const have = (s.gear[def.id] || 0) > 0;
    if (needed) { ctx.fillStyle = 'rgba(255,201,77,0.13)'; ctx.fillRect(RIGHT.x + 5, y - 2, RIGHT.w - 10, 30);
      ctx.strokeStyle = P.gold; ctx.lineWidth = 1; ctx.strokeRect(RIGHT.x + 5.5, y - 1.5, RIGHT.w - 11, 29); }
    ctx.font = `bold 13px ${SANS}`; ctx.fillStyle = have ? P.snow : 'rgba(138,143,158,0.75)';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText((needed ? '★ ' : '') + def.name, RIGHT.x + 10, y);
    ctx.font = `bold 13px ${MONO}`; ctx.fillStyle = have ? P.gold : P.red; ctx.textAlign = 'right';
    ctx.fillText(gearDisplay(s.gear, def.id, s.hornCooldown), RIGHT.x + RIGHT.w - 10, y);
    ctx.textAlign = 'left'; ctx.font = `10.5px ${SANS}`; ctx.fillStyle = P.stone;
    ctx.fillText(def.role, RIGHT.x + 10, y + 15);
    y += 32;
  }
  y += 2;
  label(ctx, 'MINIMAP — NINE REGIONS', RIGHT.x + 10, y, P.cyan); y += 17;
  const cw = 70, ch = 46;
  for (const r of REGION_DEFS) {
    const mx = RIGHT.x + 10 + r.gx * (cw + 3), my = y + r.gy * (ch + 3);
    const cur = r.id === s.regionId, target = !s.settled && r.id === s.quest.targetRegionId;
    const changed = s.world.changed && s.world.changedIds.includes(r.id);
    const visited = s.world.regions[r.id].visited;
    ctx.fillStyle = cur ? 'rgba(255,201,77,0.28)' : changed ? 'rgba(229,72,77,0.22)' : visited ? 'rgba(63,166,106,0.16)' : 'rgba(138,143,158,0.10)';
    ctx.fillRect(mx, my, cw, ch);
    ctx.strokeStyle = cur ? P.gold : target ? P.gold : changed ? P.red : 'rgba(138,143,158,0.6)';
    ctx.lineWidth = cur || target ? 2.5 : 1; ctx.strokeRect(mx + 0.5, my + 0.5, cw - 1, ch - 1);
    ctx.font = `bold 15px ${MONO}`; ctx.fillStyle = target ? P.gold : P.snow; ctx.textAlign = 'left';
    ctx.fillText(String(r.num), mx + 5, my + 3);
    ctx.font = `bold 10px ${SANS}`; ctx.fillStyle = P.text;
    ctx.fillText(r.short, mx + 22, my + 6);
    ctx.font = `bold 13px ${MONO}`;
    ctx.fillStyle = cur ? P.gold : changed ? P.red : target ? P.gold : visited ? P.pine : P.stone;
    ctx.fillText(cur ? '@ YOU' : changed ? '✗ CHANGED' : target ? '★ QUEST' : visited ? '✓ seen' : '· unseen', mx + 5, my + 24);
  }
  y += 3 * (ch + 3) + 6;
  ctx.font = `bold 12px ${SANS}`; ctx.fillStyle = P.text; ctx.textAlign = 'left';
  ctx.fillText(`NOISE ${'▮'.repeat(s.noise)}${'▯'.repeat(10 - s.noise)} ${s.noise}/10`, RIGHT.x + 10, y); y += 18;
  ctx.fillStyle = s.callTurns > 0 ? P.ember : P.stone;
  ctx.fillText(s.callTurns > 0 ? `◉ HORN ECHO: beasts converge!` : `Horn [C]: ${s.hornCooldown > 0 ? 'cooling ' + s.hornCooldown : 'READY'}`, RIGHT.x + 10, y); y += 18;
  ctx.fillStyle = s.settled ? P.cyan : P.stone;
  ctx.fillText(s.settled ? '❄ SNOWSTORM: sight cut down' : `Sight: ${s.sight >= 99 ? 'clear dusk' : s.sight + ' (dark!)'}`, RIGHT.x + 10, y);
}

function tileTint(g) {
  return { '#': 'rgba(138,143,158,0.16)', 'T': 'rgba(63,166,106,0.13)', '~': 'rgba(111,211,255,0.14)',
    '!': 'rgba(229,72,77,0.16)', '%': 'rgba(229,72,77,0.20)', '*': 'rgba(255,201,77,0.16)',
    '&': 'rgba(255,201,77,0.25)', '?': 'rgba(255,201,77,0.14)', '+': 'rgba(255,201,77,0.18)',
    'h': 'rgba(255,201,77,0.10)', '/': 'rgba(111,211,255,0.18)', '=': 'rgba(255,122,26,0.16)' }[g] || 'rgba(242,245,255,0.025)';
}

function drawMap(ctx, s, frame) {
  const rs = s.regionState;
  ctx.fillStyle = 'rgba(11,14,26,0.9)'; ctx.fillRect(MAP_X - 4, MAP_Y - 4, MAP_COLS * CELL + 8, MAP_ROWS * CELL + 8);
  ctx.strokeStyle = 'rgba(138,143,158,0.6)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(MAP_X - 3.5, MAP_Y - 3.5, MAP_COLS * CELL + 7, MAP_ROWS * CELL + 7);
  const shakeX = s.shake > 0 ? ((frame * 7) % 5) - 2 : 0;
  ctx.save(); ctx.translate(shakeX, 0);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const sight = s.sight ?? 99;
  for (let y = 0; y < MAP_ROWS; y++) for (let x = 0; x < MAP_COLS; x++) {
    const g = rs.grid[y][x], px = MAP_X + x * CELL, py = MAP_Y + y * CELL;
    const d = Math.hypot(x - s.player.x, y - s.player.y);
    const dim = d > sight ? Math.max(0.38, 1 - (d - sight) * 0.09) : 1;
    ctx.globalAlpha = dim;
    ctx.fillStyle = tileTint(g); ctx.fillRect(px, py, CELL, CELL);
    ctx.font = `bold ${g === '@' ? 19 : 17}px ${MONO}`;
    ctx.fillStyle = P[TILES[g]?.color || 'stone'];
    if (g === '*' && rs.shrine?.lit) ctx.fillStyle = P.ember;
    ctx.fillText(g === '*' && rs.shrine?.lit ? '✦' : g, px + CELL / 2, py + CELL / 2 + 1);
  }
  ctx.globalAlpha = 1;
  // footstep trail
  ctx.fillStyle = 'rgba(255,246,232,0.5)';
  for (const t of s.trail) if (t.regionId === s.regionId) {
    ctx.beginPath(); ctx.arc(MAP_X + t.x * CELL + 10, MAP_Y + t.y * CELL + 14, 2, 0, 7); ctx.fill();
  }
  // creatures
  for (const c of rs.creatures) {
    const px = MAP_X + c.x * CELL + 10, py = MAP_Y + c.y * CELL + 10;
    const t = CREATURE_TYPES[c.glyph];
    if (c.marked > 0 || s.callTurns > 0) {
      ctx.strokeStyle = P.red; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px, py, 13 + (frame % 20 < 10 ? 0 : 2), 0, 7); ctx.stroke();
      ctx.font = `bold 13px ${MONO}`; ctx.fillStyle = P.red; ctx.fillText('!', px + 11, py - 11);
      // converging arrow toward player
      const ang = Math.atan2(s.player.y - c.y, s.player.x - c.x);
      ctx.strokeStyle = P.ember; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(px + Math.cos(ang) * 15, py + Math.sin(ang) * 15);
      ctx.lineTo(px + Math.cos(ang) * 26, py + Math.sin(ang) * 26); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(229,72,77,0.20)'; ctx.beginPath(); ctx.arc(px, py, 10, 0, 7); ctx.fill();
    ctx.font = `bold 19px ${MONO}`; ctx.fillStyle = P[t.color];
    ctx.fillText(c.glyph, px, py + 1);
    if (c.hp < c.maxHp) bar(ctx, px - 11, py - 15, 22, 4, c.hp / c.maxHp, P.red);
  }
  // player
  const px = MAP_X + s.player.x * CELL + 10, py = MAP_Y + s.player.y * CELL + 10;
  const flicker = 16 + Math.sin(frame / 6) * 3;
  const grad = ctx.createRadialGradient(px, py, 2, px, py, flicker + 26);
  grad.addColorStop(0, 'rgba(255,122,26,0.30)'); grad.addColorStop(1, 'rgba(255,122,26,0)');
  ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(px, py, flicker + 26, 0, 7); ctx.fill();
  ctx.strokeStyle = P.gold; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(px, py, 12, 0, 7); ctx.stroke();
  ctx.font = `bold 21px ${MONO}`; ctx.fillStyle = P.gold; ctx.fillText('@', px, py + 1);
  // true-clue arrow at map edge
  if (s.callTurns > 0 || s.settled) {
    const targetId = s.settled ? 0 : s.quest.targetRegionId;
    const dir = directionBetween(s.regionId, targetId);
    const arrows = { north: '⬆', south: '⬇', west: '⬅', east: '➡', 'north-east': '⬈', 'north-west': '⬉', 'south-east': '⬊', 'south-west': '⬋', here: '★' };
    ctx.font = `bold 34px ${MONO}`; ctx.fillStyle = P.gold;
    const ax = dir.includes('east') ? MAP_X + MAP_COLS * CELL - 24 : dir.includes('west') ? MAP_X + 24 : MAP_X + MAP_COLS * CELL / 2;
    const ay = dir.includes('north') ? MAP_Y + 26 : dir.includes('south') ? MAP_Y + MAP_ROWS * CELL - 24 : MAP_Y + MAP_ROWS * CELL / 2;
    ctx.fillText(arrows[dir] || '★', ax, ay);
    ctx.font = `bold 11px ${SANS}`; ctx.fillText(s.settled ? 'HOME' : 'TRUE CLUE', ax, ay + 26);
  }
  ctx.restore();
  // falling snow (deterministic from frame)
  ctx.fillStyle = 'rgba(242,245,255,0.75)';
  for (let i = 0; i < (s.settled ? 130 : 55); i++) {
    const sx = MAP_X + ((i * 173 + frame * (1 + (i % 3))) % (MAP_COLS * CELL));
    const sy = MAP_Y + ((i * 97 + frame * 2) % (MAP_ROWS * CELL));
    ctx.fillRect(sx, sy, s.settled ? 3 : 2, s.settled ? 3 : 2);
  }
  if (s.settled) { // snowstorm whiteout at the edges
    const g2 = ctx.createRadialGradient(640, 264, 180, 640, 264, 520);
    g2.addColorStop(0, 'rgba(242,245,255,0)'); g2.addColorStop(1, 'rgba(242,245,255,0.42)');
    ctx.fillStyle = g2; ctx.fillRect(MAP_X, MAP_Y, MAP_COLS * CELL, MAP_ROWS * CELL);
  }
  if (s.flash > 0) { ctx.fillStyle = `rgba(255,201,77,${Math.min(0.35, s.flash / 90)})`; ctx.fillRect(MAP_X, MAP_Y, MAP_COLS * CELL, MAP_ROWS * CELL); }
  // banner
  if (s.banner) {
    ctx.fillStyle = 'rgba(11,14,26,0.88)'; ctx.fillRect(MAP_X + 60, MAP_Y + 14, MAP_COLS * CELL - 120, 64);
    ctx.strokeStyle = P.ember; ctx.lineWidth = 2.5; ctx.strokeRect(MAP_X + 60, MAP_Y + 14, MAP_COLS * CELL - 120, 64);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `bold 30px ${SANS}`; ctx.fillStyle = P.ember;
    ctx.fillText(s.banner.text, 640, MAP_Y + 38);
    ctx.font = `bold 13px ${SANS}`; ctx.fillStyle = P.text;
    ctx.fillText(s.banner.sub, 640, MAP_Y + 64);
  }
}

function drawBottom(ctx, s) {
  const enc = s.encounter;
  panel(ctx, BOT, enc ? '⚔ ENCOUNTER — CHOOSE 1 / 2 / 3 (costs printed, terrain matters)' : '🧭 THE TRAIL — WHAT THE MOUNTAIN OFFERS NOW',
    enc ? P.red : P.cyan);
  if (enc) {
    const t = CREATURE_TYPES[enc.creature.glyph];
    ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    ctx.font = `bold 17px ${SANS}`; ctx.fillStyle = P.red;
    const threat = enc.tactics.dark ? 'threat HIDDEN (no Lantern!)' : `${t.threat} · HP ${enc.creature.hp}/${enc.creature.maxHp} · hits ${t.dmg[0]}-${t.dmg[1]}`;
    ctx.fillText(`${t.glyph}  ${t.name.toUpperCase()} blocks the trail — ${threat}`, BOT.x + 12, BOT.y + 32);
    if (enc.tactics.notes.length) {
      ctx.font = `bold 12px ${SANS}`; ctx.fillStyle = P.cyan;
      ctx.fillText('TERRAIN: ' + enc.tactics.notes.join('  ·  '), BOT.x + 12, BOT.y + 54);
    }
    enc.choices.forEach((c, i) => {
      const cx = BOT.x + 12 + i * 252, cy = BOT.y + 76, cw = 240, chh = 56;
      ctx.fillStyle = c.enabled ? 'rgba(255,201,77,0.10)' : 'rgba(138,143,158,0.08)';
      ctx.fillRect(cx, cy, cw, chh);
      ctx.strokeStyle = c.enabled ? P.gold : 'rgba(138,143,158,0.5)'; ctx.lineWidth = 2;
      ctx.strokeRect(cx + 0.5, cy + 0.5, cw - 1, chh - 1);
      ctx.font = `bold 16px ${SANS}`; ctx.fillStyle = c.enabled ? P.gold : P.stone;
      ctx.fillText(`[${c.key}] ${c.title}`, cx + 10, cy + 5);
      ctx.font = `bold 12.5px ${SANS}`; ctx.fillStyle = c.enabled ? P.text : P.stone;
      wrap(ctx, c.cost, cx + 10, cy + 26, cw - 20, 14, c.enabled ? P.ember : P.stone, `bold 12.5px ${SANS}`);
      ctx.font = `11.5px ${SANS}`; ctx.fillStyle = P.stone;
      ctx.fillText(c.gain.length > 42 ? c.gain.slice(0, 42) + '…' : c.gain, cx + 10, cy + 42);
    });
  } else {
    const gate = gatingFor(s.region, s.gear);
    const near = s.regionState.creatures.length;
    ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    ctx.font = `bold 15px ${SANS}`; ctx.fillStyle = P.snow;
    ctx.fillText(`${s.region.name}: ${s.region.danger} — ${gate.label}`, BOT.x + 12, BOT.y + 34);
    const cards = [
      ['[C] THE CALL', s.hornCooldown > 0 ? `Horn cooling ${s.hornCooldown} turns` : 'Reveal clue + mark beasts', 'but every beast converges'],
      ['[E] INTERACT', 'Relic &, brazier *, cache ?', 'gear gates the danger ahead'],
      ['[R] REST', 'Spend 1 ration: stamina + 2 HP', `have ${s.gear.rations} rations · ${near} creature${near === 1 ? '' : 's'} here`],
    ];
    cards.forEach(([title, a, b], i) => {
      const cx = BOT.x + 12 + i * 252, cy = BOT.y + 62, cw = 240, chh = 66;
      ctx.fillStyle = 'rgba(111,211,255,0.07)'; ctx.fillRect(cx, cy, cw, chh);
      ctx.strokeStyle = 'rgba(111,211,255,0.55)'; ctx.lineWidth = 1.5; ctx.strokeRect(cx + 0.5, cy + 0.5, cw - 1, chh - 1);
      ctx.font = `bold 15px ${SANS}`; ctx.fillStyle = P.cyan; ctx.fillText(title, cx + 10, cy + 6);
      wrap(ctx, a, cx + 10, cy + 28, cw - 20, 14, P.text, `12.5px ${SANS}`);
      ctx.font = `11.5px ${SANS}`; ctx.fillStyle = P.stone; ctx.fillText(b, cx + 10, cy + 48);
    });
  }
  panel(ctx, LOG, '✎ MOUNTAIN LOG');
  ctx.font = `13.5px ${SANS}`; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  s.log.slice(-4).forEach((line, i) => {
    ctx.fillStyle = i === 3 ? P.text : 'rgba(255,246,232,0.62)';
    ctx.fillText('› ' + (line.length > 104 ? line.slice(0, 104) + '…' : line), LOG.x + 12, LOG.y + 32 + i * 16);
  });
}

function overlay(ctx, title, titleColor) {
  ctx.fillStyle = 'rgba(11,14,26,0.82)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const r = { x: 240, y: 70, w: 800, h: 580 };
  ctx.fillStyle = 'rgba(11,14,26,0.96)'; ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = titleColor; ctx.lineWidth = 3; ctx.strokeRect(r.x, r.y, r.w, r.h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  return r;
}
function drawTitle(ctx, s, ui) {
  const r = overlay(ctx, TITLE, P.gold);
  ctx.font = `bold 44px ${MONO}`; ctx.fillStyle = P.gold;
  ctx.fillText('▲ ' + TITLE, 640, r.y + 34);
  ctx.font = `bold 20px ${SANS}`; ctx.fillStyle = P.cyan;
  ctx.fillText(SUBTITLE + '  ·  nine regions  ·  one quest  ·  one horn', 640, r.y + 92);
  ctx.font = `15px ${SANS}`; ctx.fillStyle = P.text;
  wrap(ctx, 'One adventurer (@) crosses a seeded mountain pass, one keyboard turn at a time. Gear opens the way. The Horn reveals the truth but wakes the beasts. The way back is not the way in.',
    r.x + 70, r.y + 130, r.w - 140, 21, P.text, `15px ${SANS}`);
  ctx.textAlign = 'left';
  label(ctx, `SEED ${ui.seedEntry || s.seed} — type digits, ENTER to climb`, r.x + 70, r.y + 205, P.gold, 14);
  label(ctx, 'QUEST PREVIEW FOR THIS SEED', r.x + 70, r.y + 238, P.cyan, 13);
  wrap(ctx, `${s.quest.name}. "${s.quest.clue}"`, r.x + 70, r.y + 258, r.w - 140, 19, P.text, `14px ${SANS}`);
  label(ctx, 'HOW IT PLAYS', r.x + 70, r.y + 312, P.cyan, 13);
  const lines = [
    'Every ordinary encounter is a real choice: FIGHT / LURE / SLIP PAST, costs printed.',
    'Rope, Lantern, Crampons, Torch: what you carry decides where you can go.',
    'Settle the quest and THE PASS CHANGES — avalanche, shortcut, migrated beasts, snowstorm.',
    'The run ends at Base Camp alive, or in a run report under the snow.',
  ];
  ctx.font = `14px ${SANS}`; ctx.fillStyle = P.text;
  lines.forEach((l, i) => ctx.fillText('› ' + l, r.x + 70, r.y + 334 + i * 22));
  ctx.textAlign = 'center';
  ctx.font = `bold 22px ${SANS}`; ctx.fillStyle = P.ember;
  ctx.fillText('PRESS ENTER — THE MOUNTAIN IS CALLING', 640, r.y + 446);
  ctx.font = `13px ${SANS}`; ctx.fillStyle = P.stone;
  ctx.fillText('Arrows/WASD move · C horn · E interact · G gear · 1/2/3 choose · R rest · P pause · H help · M mute', 640, r.y + 482);
  ctx.font = `italic 12px ${SANS}`;
  ctx.fillText(CREDITS_LINE, 640, r.y + 512);
}
function drawEnd(ctx, s) {
  const won = s.outcome === 'victory';
  const r = overlay(ctx, '', won ? P.gold : P.red);
  ctx.font = `bold 46px ${SANS}`; ctx.fillStyle = won ? P.gold : P.red;
  ctx.fillText(won ? '★ QUEST COMPLETE ★' : '† THE MOUNTAIN KEEPS YOU †', 640, r.y + 30);
  ctx.font = `bold 17px ${SANS}`; ctx.fillStyle = P.text;
  ctx.fillText(s.quest.name + (won ? ' — settled, and home alive.' : ' — unfinished.'), 640, r.y + 92);
  wrap(ctx, s.cause, r.x + 90, r.y + 122, r.w - 180, 20, P.cyan, `italic 15px ${SANS}`);
  const stats = [
    ['Seed', s.seed], ['Turns survived', s.turn], ['Regions visited', `${s.stats.visited.size}/9`],
    ['Creatures driven off', s.stats.kills], ['Gear found', s.stats.gearFound],
    ['Horn calls sounded', s.stats.calls], ['Rests taken', s.stats.rests],
    ['HP remaining', `${s.hp}/${s.maxHp}`], ['Quest progress', `${s.quest.progress}/${s.quest.goal}`],
    ['RUN SCORE', s.score()],
  ];
  ctx.textAlign = 'left';
  stats.forEach(([k, v], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = r.x + 80 + col * 360, y = r.y + 176 + row * 40;
    ctx.fillStyle = 'rgba(242,245,255,0.05)'; ctx.fillRect(x, y, 320, 32);
    ctx.font = `13px ${SANS}`; ctx.fillStyle = P.stone; ctx.fillText(k.toUpperCase(), x + 12, y + 9);
    ctx.font = `bold 20px ${MONO}`; ctx.fillStyle = k === 'RUN SCORE' ? P.gold : P.snow;
    ctx.textAlign = 'right'; ctx.fillText(String(v), x + 308, y + 5); ctx.textAlign = 'left';
  });
  const y2 = r.y + 176 + 5 * 40 + 14;
  label(ctx, 'ENCOUNTERS RESOLVED BY CHOICE — YOUR TACTICAL FINGERPRINT', r.x + 80, y2, P.cyan, 13);
  ctx.font = `bold 16px ${SANS}`; ctx.fillStyle = P.text;
  ctx.fillText(`⚔ FIGHT ${s.stats.choices.fight}      ◐ LURE ${s.stats.choices.lure}      ➤ SLIP PAST ${s.stats.choices.slip}`,
    r.x + 80, y2 + 24);
  ctx.textAlign = 'center';
  ctx.font = `bold 23px ${SANS}`; ctx.fillStyle = P.ember;
  ctx.fillText('PLAY AGAIN — PRESS ENTER FOR A NEW SEED', 640, y2 + 62);
  ctx.font = `13px ${SANS}`; ctx.fillStyle = P.stone;
  ctx.fillText('Gear carried home: ' + GEAR_DEFS.filter((g) => (s.gear[g.id] || 0) > 0).map((g) => g.name).join(' · '), 640, y2 + 96);
  ctx.font = `italic 12px ${SANS}`;
  ctx.fillText(CREDITS_LINE, 640, y2 + 120);
}
function drawPauseHelp(ctx, s) {
  const r = overlay(ctx, '', P.cyan);
  ctx.font = `bold 38px ${SANS}`; ctx.fillStyle = P.cyan;
  ctx.fillText(s.screen === 'pause' ? '❚❚ PAUSED — THE WIND HOLDS ITS BREATH' : 'HELP — EVERY KEY ON THE PASS', 640, r.y + 36);
  ctx.textAlign = 'left';
  CONTROLS.forEach(([k, v], i) => {
    const y = r.y + 110 + i * 34;
    ctx.fillStyle = 'rgba(242,245,255,0.05)'; ctx.fillRect(r.x + 90, y, r.w - 180, 28);
    ctx.font = `bold 15px ${MONO}`; ctx.fillStyle = P.gold; ctx.fillText(k, r.x + 106, y + 6);
    ctx.font = `14px ${SANS}`; ctx.fillStyle = P.text; ctx.fillText(v, r.x + 330, y + 7);
  });
  ctx.textAlign = 'center'; ctx.font = `bold 16px ${SANS}`; ctx.fillStyle = P.ember;
  ctx.fillText(s.screen === 'pause' ? 'P or ENTER to resume · H for help' : 'H or ENTER to return to the trail', 640, r.y + 110 + CONTROLS.length * 34 + 18);
  ctx.font = `italic 12px ${SANS}`; ctx.fillStyle = P.stone;
  ctx.fillText(CREDITS_LINE, 640, r.y + 110 + CONTROLS.length * 34 + 48);
}

export function draw(ctx, s, frame = 0, ui = {}) {
  ctx.fillStyle = P.bg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // dusk gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, 'rgba(111,211,255,0.07)'); bg.addColorStop(0.5, 'rgba(255,122,26,0.045)'); bg.addColorStop(1, 'rgba(11,14,26,0)');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawTopBar(ctx, s);
  drawLeft(ctx, s);
  drawMap(ctx, s, frame);
  drawRight(ctx, s);
  drawBottom(ctx, s);
  if (s.screen === 'title') drawTitle(ctx, s, ui);
  else if (s.screen === 'end') drawEnd(ctx, s);
  else if (s.screen === 'pause' || s.screen === 'help') drawPauseHelp(ctx, s);
}
