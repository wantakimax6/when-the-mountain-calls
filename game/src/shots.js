// shots.js — deterministic screenshot states (?shot=start|call|return|end&seed=7).
// One job: stage real game states so each screenshot is a reproducible render.
export function stageShot(s, shot) {
  s.screen = 'playing';
  s.gear = { rope: 2, lantern: 72, crampons: 3, torch: 3, rations: 4, horn: 1, pick: 2, boots: 80, charm: 1 };
  if (shot === 'start') {
    // Cover: mid-run on the Frozen Lake, Stone Wolf encounter open, all HUD live.
    s.regionId = 2; s.player = { x: 17, y: 10 };
    s.hp = 19; s.stamina = 9; s.turn = 47; s.noise = 3;
    s.stats.kills = 2; s.stats.gearFound = 3; s.stats.calls = 1; s.stats.choices = { fight: 2, lure: 1, slip: 1 };
    s.stats.visited = new Set([0, 1, 2]);
    for (const id of [0, 1, 2]) s.world.regions[id].visited = true;
    const rs = s.regionState;
    rs.grid[10][17] = 'h'; rs.grid[10][16] = 'O'; rs.grid[9][17] = '~'; rs.grid[11][18] = '~';
    rs.creatures = [
      { glyph: 'w', x: 18, y: 10, hp: 9, maxHp: 9, id: 'cover-wolf', alert: 3, cooldown: 0, marked: 0 },
      { glyph: 'L', x: 27, y: 5, hp: 10, maxHp: 10, id: 'cover-leopard', alert: 0, cooldown: 0, marked: 0 },
      { glyph: 'w', x: 8, y: 15, hp: 9, maxHp: 9, id: 'cover-wolf2', alert: 0, cooldown: 0, marked: 0 },
    ];
    s.trail = [13, 14, 15, 16].map((x) => ({ x, y: 11, regionId: 2 }));
    s.log = ['Region 3/9 — Frozen Lake. Thin ice.', 'Crampons hold: danger held back.',
      'The Sunken Bell glints east (&).', 'A Stone Wolf blocks the trail. Choose: 1, 2 or 3.'];
    s.openEncounter(rs.creatures[0]);
    s.log = ['Region 3/9 — Frozen Lake. Thin ice.', 'Crampons hold: danger held back.',
      'High ground h under your boots.', 'A Stone Wolf blocks the trail. Choose: 1, 2 or 3.'];
  } else if (shot === 'call') {
    // The Call: horn sounded in Pine Hollow, beasts marked and converging.
    s.regionId = 1; s.player = { x: 18, y: 10 };
    s.hp = 21; s.stamina = 10; s.turn = 23; s.noise = 6;
    s.hornCooldown = 8; s.callTurns = 4; s.stats.calls = 1;
    s.stats.visited = new Set([0, 1]);
    for (const id of [0, 1]) s.world.regions[id].visited = true;
    const rs = s.regionState;
    rs.creatures = [
      { glyph: 'w', x: 13, y: 7, hp: 9, maxHp: 9, id: 'call-w1', alert: 6, cooldown: 0, marked: 4 },
      { glyph: 'w', x: 24, y: 8, hp: 9, maxHp: 9, id: 'call-w2', alert: 6, cooldown: 0, marked: 4 },
      { glyph: 'L', x: 22, y: 14, hp: 10, maxHp: 10, id: 'call-l1', alert: 6, cooldown: 0, marked: 4 },
      { glyph: 'b', x: 12, y: 14, hp: 6, maxHp: 6, id: 'call-b1', alert: 6, cooldown: 0, marked: 4 },
    ];
    s.setBanner('THE MOUNTAIN ANSWERS', 'True clue revealed east. 4 beasts turn toward you.', 99);
    s.log = ['Region 2/9 — Pine Hollow. Wolf country.', 'You sound the Horn of Calling.',
      'Four beasts turn toward you.', 'The true clue burns gold: EAST, to the Frozen Lake.'];
  } else if (shot === 'return') {
    // The Changed Pass: bell recovered, avalanche + shortcut + snowstorm.
    s.regionId = 2; s.player = { x: 20, y: 10 };
    s.quest.progress = 1;
    s.stats.visited = new Set([0, 1, 2, 3, 4]);
    for (const id of [0, 1, 2, 3, 4]) s.world.regions[id].visited = true;
    s.settleQuest();
    s.regionId = 1; s.player = { x: 19, y: 10 };
    s.hp = 14; s.stamina = 6; s.turn = 88; s.noise = 4; s.sight = 11;
    s.stats.kills = 5; s.stats.gearFound = 6; s.stats.calls = 3; s.stats.rests = 2; s.stats.choices = { fight: 4, lure: 2, slip: 3 };
    const rs = s.regionState;
    rs.grid[10][19] = '.'; rs.grid[10][18] = '.';
    rs.creatures = [
      { glyph: 'L', x: 26, y: 7, hp: 10, maxHp: 10, id: 'ret-l', alert: 3, cooldown: 0, marked: 0, migrated: true },
      { glyph: 'w', x: 29, y: 13, hp: 9, maxHp: 9, id: 'ret-w', alert: 3, cooldown: 0, marked: 0, migrated: true },
    ];
    s.setBanner('THE PASS HAS CHANGED', 'Avalanche seals the old trail %. A shortcut crack / opens below. Snowstorm!', 99);
    s.log = ['You lift the Sunken Bell. It rings once, by itself.',
      'THE PASS HAS CHANGED. The way back is not the way in.',
      'Beasts have migrated into Pine Hollow.', 'Return to Base Camp (Region 1) alive.'];
  } else if (shot === 'end') {
    s.regionId = 0; s.player = { x: 19, y: 12 };
    s.quest.progress = 1; s.settled = true; s.world.changed = true; s.world.changedIds = [1, 3, 5];
    s.hp = 11; s.stamina = 5; s.turn = 132; s.noise = 1;
    s.stats = { kills: 6, gearFound: 7, visited: new Set([0, 1, 2, 3, 4, 5, 6, 8]),
      choices: { fight: 5, lure: 3, slip: 4 }, calls: 4, rests: 3 };
    for (const id of s.stats.visited) s.world.regions[id].visited = true;
    s.log = ['Base Camp hearth-light through the snow.', 'You came home alive.'];
    s.endRun(true, 'You came home alive, bell in hand, and the mountain let you go — this time.');
  }
  return s;
}
