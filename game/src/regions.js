// regions.js — the nine connected regions of the pass. One job: region data.
// Grid is a 3x3 snake: Base Camp bottom-left, Summit Altar top-right.
export const REGION_DEFS = [
  { id: 0, num: 1, name: 'Base Camp', short: 'BASE', gx: 0, gy: 2, biome: 'camp',
    danger: 'Biting dusk', dangerNote: 'Safe hearth. Come back here alive to end the run.',
    needs: [], helps: ['torch', 'rations'], creatures: [] },
  { id: 1, num: 2, name: 'Pine Hollow', short: 'PINE', gx: 1, gy: 2, biome: 'pine',
    danger: 'Wolf country', dangerNote: 'Stone Wolves hunt the pines. A lantern cache waits here.',
    needs: [], helps: ['lantern', 'boots'], creatures: ['w', 'w'] },
  { id: 2, num: 3, name: 'Frozen Lake', short: 'LAKE', gx: 2, gy: 2, biome: 'lake',
    danger: 'Thin ice', dangerNote: 'Ice bites without Crampons or a lit Torch.',
    needs: ['crampons', 'torch'], helps: ['crampons', 'torch'], creatures: ['w', 'L'] },
  { id: 3, num: 4, name: 'Ice Steps', short: 'STEPS', gx: 2, gy: 1, biome: 'ice',
    danger: 'Ice slope', dangerNote: 'Crampons hold here. Bare boots slide and bleed.',
    needs: ['crampons'], helps: ['pick', 'crampons'], creatures: ['Y', 'L'] },
  { id: 4, num: 5, name: 'Shrine Rise', short: 'SHRINE', gx: 1, gy: 1, biome: 'shrine',
    danger: 'Curse wind', dangerNote: 'Braziers burn here. A Mountain Charm wards the wind.',
    needs: ['charm'], helps: ['boots', 'charm'], creatures: ['Y', 'b'] },
  { id: 5, num: 6, name: 'Cliff Gap', short: 'CLIFF', gx: 0, gy: 1, biome: 'cliff',
    danger: 'The gap', dangerNote: 'Rope crosses the gap. Without it, every step costs blood.',
    needs: ['rope'], helps: ['rope', 'pick'], creatures: ['L', 'R'] },
  { id: 6, num: 7, name: 'Dark Caves', short: 'CAVES', gx: 0, gy: 0, biome: 'cave',
    danger: 'Total dark', dangerNote: 'A Lantern reveals threats. In darkness you guess.',
    needs: ['lantern'], helps: ['lantern', 'rations'], creatures: ['b', 'b', 'Y'] },
  { id: 7, num: 8, name: 'Wurm Den', short: 'WURM', gx: 1, gy: 0, biome: 'den',
    danger: 'The White Wurm', dangerNote: 'Something old breathes under the snow here.',
    needs: ['pick', 'charm'], helps: ['rations', 'torch'], creatures: ['w', 'b'] },
  { id: 8, num: 9, name: 'Summit Altar', short: 'SUMMIT', gx: 2, gy: 0, biome: 'summit',
    danger: 'Killing cold', dangerNote: 'Torch or Charm against the cold. The altar watches.',
    needs: ['torch', 'charm'], helps: ['charm', 'torch'], creatures: ['Y', 'L'] },
];
export const regionByGrid = (gx, gy) => REGION_DEFS.find((r) => r.gx === gx && r.gy === gy) || null;
export function neighbours(region) {
  const out = {};
  const n = regionByGrid(region.gx, region.gy - 1); if (n) out.N = n.id;
  const s = regionByGrid(region.gx, region.gy + 1); if (s) out.S = s.id;
  const w = regionByGrid(region.gx - 1, region.gy); if (w) out.W = w.id;
  const e = regionByGrid(region.gx + 1, region.gy); if (e) out.E = e.id;
  return out;
}
export function directionBetween(fromId, toId) {
  const a = REGION_DEFS[fromId], b = REGION_DEFS[toId];
  const dx = b.gx - a.gx, dy = b.gy - a.gy;
  if (dx === 0 && dy === 0) return 'here';
  const ns = dy < 0 ? 'north' : dy > 0 ? 'south' : '';
  const ew = dx > 0 ? 'east' : dx < 0 ? 'west' : '';
  return (ns + (ns && ew ? '-' : '') + ew) || 'here';
}
export const DIRS = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, W: { x: -1, y: 0 }, E: { x: 1, y: 0 } };
export const OPPOSITE = { N: 'S', S: 'N', W: 'E', E: 'W' };
