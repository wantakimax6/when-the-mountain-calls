// encounters.js — creatures and the three-way tactical choice. One job: encounter rules.
// This is the first-place measure: every ordinary encounter offers FIGHT / LURE /
// SLIP PAST with costs printed on screen, and terrain changes the odds.
export const CREATURE_TYPES = {
  w: { glyph: 'w', name: 'Stone Wolf', hp: 9, dmg: [3, 6], threat: 'Lunging pack hunter',
       lure: 'rations', lureLabel: '1 ration', loot: '+pelt, +1 ration', color: 'ember' },
  b: { glyph: 'b', name: 'Cave Bat Swarm', hp: 6, dmg: [2, 4], threat: 'Blinding wings in the dark',
       lure: 'torch', lureLabel: '1 torch', loot: '+bat guano charm', color: 'stone' },
  Y: { glyph: 'Y', name: 'Ice Wraith', hp: 11, dmg: [4, 7], threat: 'Cold that thinks',
       lure: 'charm', lureLabel: '1 charm', loot: '+frost, +1 torch', color: 'cyan' },
  L: { glyph: 'L', name: 'Snow Leopard', hp: 10, dmg: [3, 7], threat: 'Silent ambush predator',
       lure: 'rations', lureLabel: '1 ration', loot: '+pelt, +2 rations', color: 'snow' },
  R: { glyph: 'R', name: 'Rockfall', hp: 8, dmg: [4, 8], threat: 'The cliff is falling on you',
       lure: 'rope', lureLabel: '1 rope coil', loot: '+clear trail, +1 pick edge', color: 'red' },
  W: { glyph: 'W', name: 'THE WHITE WURM', hp: 18, dmg: [5, 9], threat: 'Old hunger under the snow',
       lure: null, lureLabel: 'cannot be lured', loot: 'the pass is free', color: 'red', boss: true },
};

// Terrain tactics around the player: high ground, choke point, boulder, darkness.
export function terrainTactics(grid, player, region, gear) {
  const at = (x, y) => (grid[y] && grid[y][x]) || '#';
  const here = at(player.x, player.y);
  const around = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => at(player.x + dx, player.y + dy));
  const walls = around.filter((g) => '#T^%'.includes(g)).length;
  const dark = region.biome === 'cave' && !(gear.lantern > 0);
  return {
    highGround: here === 'h' || around.includes('h'),
    choke: walls >= 3,
    boulderNear: around.includes('O'),
    dark,
    onIce: here === '~',
    notes: [
      here === 'h' || around.includes('h') ? 'HIGH GROUND h: Fight +2, hurt -1' : null,
      walls >= 3 ? 'CHOKE POINT: only one beast reaches you' : null,
      around.includes('O') ? 'BOULDER O beside you: push it to block the trail' : null,
      dark ? 'DARKNESS: no Lantern — threat hidden, Fight is a guess' : null,
      here === '~' ? 'ON ICE ~: footing poor unless Crampons hold' : null,
    ].filter(Boolean),
  };
}

// Build the three printed choices with exact costs for this creature/terrain/gear.
export function buildChoices(creature, tactics, gear, noise) {
  const t = CREATURE_TYPES[creature.glyph];
  const fightBonus = (tactics.highGround ? 2 : 0) + (gear.pick > 0 ? 1 : 0) - (tactics.dark ? 2 : 0);
  const hurtLo = Math.max(1, t.dmg[0] - (tactics.highGround ? 1 : 0) - (tactics.choke ? 1 : 0));
  const hurtHi = Math.max(hurtLo, t.dmg[1] - (tactics.highGround ? 1 : 0));
  const lureOk = t.lure && gear[t.lure] > 0;
  const boots = gear.boots > 0;
  return [
    { key: '1', id: 'fight', title: 'FIGHT',
      cost: `risk ${hurtLo}-${hurtHi} HP${tactics.dark ? ' (hidden!)' : ''}`,
      gain: `deal ${4 + fightBonus}-${7 + fightBonus} dmg · ${t.loot}`,
      note: tactics.highGround ? 'High ground is yours.' : tactics.choke ? 'Choke point: it comes alone.' : 'Straight up. Noise +2.',
      enabled: true },
    { key: '2', id: 'lure', title: 'LURE AWAY',
      cost: t.lure ? `spend ${t.lureLabel} (have ${gear[t.lure] || 0})` : t.lureLabel,
      gain: 'it leaves, quiet · noise -1 · no loot',
      note: lureOk ? 'Safe and silent. Gear is the price.' : 'You lack what it wants.',
      enabled: !!lureOk },
    { key: '3', id: 'slip', title: 'SLIP PAST',
      cost: boots ? 'Boots of Silence: free, silent' : `2 turns, noise +${2 + Math.floor(noise / 4)}, may be caught`,
      gain: 'keep your gear · gain the trail beyond',
      note: boots ? 'Your boots earn their keep.' : tactics.boulderNear ? 'Push the boulder O behind you.' : 'Fast feet or loud feet.',
      enabled: true },
  ];
}
