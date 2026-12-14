// gear.js — carried gear, counts, and danger gating. One job: inventory rules.
export const GEAR_DEFS = [
  { id: 'rope', name: 'Rope', unit: 'coils', role: 'crosses Cliff Gap' },
  { id: 'lantern', name: 'Lantern', unit: '% oil', role: 'lights Dark Caves' },
  { id: 'crampons', name: 'Crampons', unit: 'spikes', role: 'holds on ice' },
  { id: 'torch', name: 'Torch', unit: 'x', role: 'wards cold dark' },
  { id: 'rations', name: 'Rations', unit: 'x', role: 'lure / rest [R]' },
  { id: 'horn', name: 'Horn of Calling', unit: 'ready', role: 'clue + mark [C]' },
  { id: 'pick', name: 'Climbing Pick', unit: 'edge', role: 'breaks rubble' },
  { id: 'boots', name: 'Boots of Silence', unit: '%', role: 'free Slip Past' },
  { id: 'charm', name: 'Mountain Charm', unit: 'x', role: 'wards curse' },
];
export const gearName = (id) => (GEAR_DEFS.find((g) => g.id === id) || {}).name || id;
export function createInitialGear() {
  return { rope: 2, lantern: 0, crampons: 2, torch: 3, rations: 5, horn: 1, pick: 2, boots: 0, charm: 1 };
}
export const hasGear = (gear, id) => (gear[id] || 0) > 0;
// A region is "gated" when it names needed gear and the player carries none of it.
export function gatingFor(region, gear) {
  if (!region.needs.length) return { gated: false, safe: true, label: 'No gear gate here' };
  const carried = region.needs.filter((id) => hasGear(gear, id));
  const names = region.needs.map(gearName).join(' or ');
  return carried.length
    ? { gated: true, safe: true, label: `${names}: carried — danger held back`, carried }
    : { gated: true, safe: false, label: `NEEDS ${names} — danger will hurt you`, carried };
}
export function grantGear(gear, id) {
  const gains = { rope: 2, lantern: 100, crampons: 3, torch: 2, rations: 3, horn: 1, pick: 2, boots: 100, charm: 1 };
  gear[id] = Math.min(id === 'lantern' || id === 'boots' ? 100 : 9, (gear[id] || 0) + (gains[id] || 1));
  return gear[id];
}
export function gearDisplay(gear, id, hornCooldown) {
  if (id === 'horn') return hornCooldown > 0 ? `cooling ${hornCooldown}` : 'READY [C]';
  const v = gear[id] || 0;
  if (v <= 0) return '— missing';
  if (id === 'lantern' || id === 'boots') return `${v}%`;
  if (id === 'torch' || id === 'rations' || id === 'charm') return `x${v}`;
  return `${v}`;
}
