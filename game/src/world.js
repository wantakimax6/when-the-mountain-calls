// world.js — seeded generation of the nine region maps. One job: build the pass.
import { MAP_COLS, MAP_ROWS, TILES } from './config.js';
import { createRng } from './random.js';
import { REGION_DEFS, neighbours, DIRS } from './regions.js';
import { CREATURE_TYPES } from './encounters.js';

const BIOME_FILL = {
  camp: [',', ',', '.', ':', 'T'], pine: [',', 'T', 'T', '.', ':'],
  lake: ['~', '~', ',', "'", ':'], ice: ['~', ',', "'", ':', '^'],
  shrine: [',', ':', '.', 'T', 'h'], cliff: [':', '!', ':', '^', ','],
  cave: ['#', ':', ':', '.', 'O'], den: [',', ':', 'O', "'", '^'],
  summit: [',', '^', "'", ':', 'h'],
};
export const portalSpot = (dir) => ({
  N: { x: Math.floor(MAP_COLS / 2), y: 0 }, S: { x: Math.floor(MAP_COLS / 2), y: MAP_ROWS - 1 },
  W: { x: 0, y: Math.floor(MAP_ROWS / 2) }, E: { x: MAP_COLS - 1, y: Math.floor(MAP_ROWS / 2) },
}[dir]);

function carve(grid, x0, y0, x1, y1, rng, brush = '.') {
  let x = x0, y = y0;
  for (let guard = 0; guard < 400 && (x !== x1 || y !== y1); guard++) {
    grid[y][x] = brush;
    if (x !== x1 && (y === y1 || rng.chance(0.55))) x += Math.sign(x1 - x);
    else if (y !== y1) y += Math.sign(y1 - y);
  }
  grid[y1][x1] = brush;
}
const freeSpot = (grid, rng, avoid) => {
  for (let i = 0; i < 200; i++) {
    const x = rng.int(2, MAP_COLS - 3), y = rng.int(2, MAP_ROWS - 3);
    if (TILES[grid[y][x]]?.passable && !avoid.some((a) => Math.abs(a.x - x) + Math.abs(a.y - y) < 4)) return { x, y };
  }
  return { x: 5, y: 5 };
};

export function generateRegion(seed, regionId, quest, changed) {
  const region = REGION_DEFS[regionId];
  const rng = createRng(seed * 7919 + regionId * 104729 + (changed ? 31337 : 0));
  const fill = BIOME_FILL[region.biome];
  const grid = Array.from({ length: MAP_ROWS }, (_, y) =>
    Array.from({ length: MAP_COLS }, (_, x) =>
      x === 0 || y === 0 || x === MAP_COLS - 1 || y === MAP_ROWS - 1 ? '#' : rng.pick(fill)));
  const cx = Math.floor(MAP_COLS / 2), cy = Math.floor(MAP_ROWS / 2);
  // Trails from centre to every pass, plus a wandering loop for density.
  const links = neighbours(region);
  for (const dir of Object.keys(links)) { const p = portalSpot(dir); carve(grid, cx, cy, p.x, p.y, rng); grid[p.y][p.x] = '+'; }
  carve(grid, rng.int(3, 10), rng.int(2, 6), rng.int(MAP_COLS - 11, MAP_COLS - 4), rng.int(MAP_ROWS - 7, MAP_ROWS - 3), rng, rng.pick(['.', ',', ':']));
  carve(grid, rng.int(3, 8), rng.int(MAP_ROWS - 6, MAP_ROWS - 3), rng.int(MAP_COLS - 9, MAP_COLS - 4), rng.int(2, 5), rng, '.');
  // Biome set pieces.
  if (region.biome === 'lake') for (let i = 0; i < 90; i++) grid[rng.int(2, MAP_ROWS - 3)][rng.int(3, MAP_COLS - 4)] = '~';
  if (region.biome === 'cliff') { // a gap band crossed by a rope bridge
    const gx = rng.int(15, 22);
    for (let y = 1; y < MAP_ROWS - 1; y++) { grid[y][gx] = '!'; grid[y][gx + 1] = '!'; }
    grid[cy][gx] = '='; grid[cy][gx + 1] = '=';
  }
  if (region.biome === 'cave') for (let i = 0; i < 46; i++) grid[rng.int(1, MAP_ROWS - 2)][rng.int(1, MAP_COLS - 2)] = '#';
  if (region.biome === 'camp') { grid[cy][cx] = '*'; grid[cy - 1][cx - 2] = 'T'; grid[cy + 1][cx + 2] = 'T'; }
  // Tactical terrain: high ground, boulders, danger pockets.
  for (let i = 0; i < 5; i++) { const s = freeSpot(grid, rng, []); grid[s.y][s.x] = 'h'; }
  for (let i = 0; i < 4; i++) { const s = freeSpot(grid, rng, []); grid[s.y][s.x] = 'O'; }
  if (region.needs.length) for (let i = 0; i < 14; i++) { const s = freeSpot(grid, rng, []); if (grid[s.y][s.x] !== '+') grid[s.y][s.x] = '!'; }
  // Re-carve pass trails so the region is always traversable.
  for (const dir of Object.keys(links)) { const p = portalSpot(dir); carve(grid, cx, cy, p.x, p.y, rng); grid[p.y][p.x] = '+'; }
  grid[cy][cx] = region.biome === 'camp' ? '*' : '.';

  const placed = [{ x: cx, y: cy }];
  const caches = [];
  for (const gearId of region.helps) {
    const s = freeSpot(grid, rng, placed); placed.push(s);
    grid[s.y][s.x] = '?'; caches.push({ ...s, gearId, taken: false });
  }
  let shrine = null, relic = null;
  if ((quest.type === 'curse' && quest.brazierRegions.includes(regionId)) || regionId === 4) {
    const s = freeSpot(grid, rng, placed); placed.push(s); grid[s.y][s.x] = '*';
    shrine = { ...s, lit: false, quest: quest.type === 'curse' };
  }
  if (quest.type === 'relic' && quest.targetRegionId === regionId) {
    const s = { x: cx + 6, y: cy - 3 }; grid[s.y][s.x] = '&'; relic = { ...s, taken: false }; placed.push(s);
  }
  const creatures = region.creatures.map((g, i) => {
    const s = freeSpot(grid, rng, placed); placed.push(s);
    return { glyph: g, ...s, hp: CREATURE_TYPES[g].hp, maxHp: CREATURE_TYPES[g].hp, id: `${regionId}-${i}`, alert: 0, cooldown: 0, marked: 0 };
  });
  if (quest.type === 'beast' && regionId === 7) {
    const s = { x: cx + 5, y: cy }; grid[s.y][s.x] = '.';
    creatures.push({ glyph: 'W', ...s, hp: 18, maxHp: 18, id: 'boss', alert: 0, cooldown: 0, marked: 0 });
  }
  if (changed) applyPassChanges(grid, region, rng);
  return { region, grid, creatures, caches, shrine, relic, links, visited: false };
}

// THE PASS CHANGES: avalanche seals a trail, a shortcut crack opens, beasts migrate in.
export function applyPassChanges(grid, region, rng) {
  const cy = Math.floor(MAP_ROWS / 2), cx = Math.floor(MAP_COLS / 2);
  for (let x = 8; x < 15; x++) { if (grid[cy][x] !== '+') grid[cy][x] = '%'; if (grid[cy - 1][x] !== '+') grid[cy - 1][x] = '%'; }
  // A new shortcut crack opens below the rubble — carved end to end so the
  // changed pass is always traversable, just never the way you came in.
  for (let x = 1; x <= 7; x++) grid[cy][x] = grid[cy][x] === '+' ? '+' : '.';
  for (let y = cy; y <= cy + 2; y++) grid[y][7] = '/';
  for (let x = 7; x <= 17; x++) grid[cy + 2][x] = '/';
  for (let y = cy; y <= cy + 2; y++) grid[y][17] = '/';
  for (let x = 17; x <= cx; x++) if (grid[cy][x] !== '%') grid[cy][x] = '.';
  return grid;
}
export function migrateBeasts(world, clearedIds) {
  const rng = createRng(world.seed * 31 + 977);
  for (const id of clearedIds.slice(0, 2)) {
    const r = world.regions[id];
    if (!r || id === 0) continue;
    const s = freeSpot(r.grid, rng, []);
    r.creatures.push({ glyph: rng.pick(['w', 'L']), ...s, hp: 10, maxHp: 10, id: `mig-${id}`, alert: 3, cooldown: 0, marked: 0, migrated: true });
  }
}
export function generateWorld(seed, quest) {
  const regions = REGION_DEFS.map((r) => generateRegion(seed, r.id, quest, false));
  return { seed, regions, changed: false, changedIds: [] };
}
export const tileAt = (regionState, x, y) => (regionState.grid[y] && regionState.grid[y][x]) || '#';
export const isPassable = (g) => !!TILES[g]?.passable;
export { DIRS };
