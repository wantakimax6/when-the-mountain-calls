// config.js — palette, dimensions, glyphs. One job: shared constants.
export const PALETTE = {
  bg: '#0B0E1A', stone: '#8A8F9E', snow: '#F2F5FF', pine: '#3FA66A',
  ember: '#FF7A1A', gold: '#FFC94D', red: '#E5484D', cyan: '#6FD3FF', text: '#FFF6E8',
};
export const VIEW_W = 1280, VIEW_H = 720;
export const MAP_COLS = 38, MAP_ROWS = 20;
export const CREDITS_LINE = 'All art drawn in code. No external assets.';
export const TITLE = 'WHEN THE MOUNTAIN CALLS';
export const SUBTITLE = 'THE ASCII ROGUELIKE';

// Tile glyphs. passable=false blocks movement; danger hurts without its gear.
export const TILES = {
  '#': { name: 'stone wall', color: 'stone', passable: false },
  '.': { name: 'trail', color: 'snow', passable: true },
  ',': { name: 'snowfield', color: 'snow', passable: true },
  "'": { name: 'drift', color: 'cyan', passable: true },
  ':': { name: 'scree', color: 'stone', passable: true },
  'T': { name: 'pine', color: 'pine', passable: false },
  '^': { name: 'peak', color: 'snow', passable: false },
  'h': { name: 'high ground', color: 'gold', passable: true, high: true },
  '~': { name: 'ice / water', color: 'cyan', passable: true, danger: 'ice' },
  '!': { name: 'danger', color: 'red', passable: true, danger: 'region' },
  '=': { name: 'rope bridge', color: 'ember', passable: true },
  '%': { name: 'avalanche rubble', color: 'red', passable: false },
  '+': { name: 'mountain pass', color: 'gold', passable: true, portal: true },
  '*': { name: 'shrine brazier', color: 'gold', passable: true, shrine: true },
  '?': { name: 'gear cache', color: 'gold', passable: true, cache: true },
  '&': { name: 'the Sunken Bell', color: 'gold', passable: true, relic: true },
  'O': { name: 'boulder', color: 'stone', passable: false, boulder: true },
  '/': { name: 'shortcut crack', color: 'cyan', passable: true, shortcut: true },
  '@': { name: 'you', color: 'gold', passable: true },
};
export const LEGEND = [
  ['@', 'you'], ['#', 'wall'], ['.', 'trail'], ['~', 'ice'], ['^', 'peak'],
  ['T', 'pine'], ['*', 'shrine'], ['!', 'danger'], ['+', 'pass'], ['?', 'cache'],
  ['O', 'boulder'], ['h', 'high ground'], ['%', 'rubble'], ['&', 'relic'],
];
export const CONTROLS = [
  ['Arrows / WASD', 'move one tile (one turn)'],
  ['C', 'sound the Horn of Calling'],
  ['E', 'interact: relic, brazier, cache'],
  ['G', 'pick up gear cache'],
  ['1 / 2 / 3', 'choose in an encounter'],
  ['R', 'rest: 1 ration, restore stamina'],
  ['P', 'pause'], ['H', 'help'], ['M', 'mute'], ['N', 'new run, new seed'],
];
