// state.js — game state machine and turn loop. One job: rules of play.
import { MAP_COLS, MAP_ROWS, TILES } from './config.js';
import { createRng, normalizeSeed, clamp, dist } from './random.js';
import { REGION_DEFS, DIRS, OPPOSITE } from './regions.js';
import { createQuestForSeed } from './quest.js';
import { createInitialGear, gatingFor, grantGear, gearName } from './gear.js';
import { CREATURE_TYPES, terrainTactics, buildChoices } from './encounters.js';
import { generateWorld, generateRegion, migrateBeasts, tileAt, isPassable, portalSpot } from './world.js';

export class GameState {
  constructor(seed = 7) { this.reset(seed, 'title'); }
  reset(seed = 7, screen = 'playing') {
    this.seed = normalizeSeed(seed);
    this.rng = createRng(this.seed ^ 0x5eed);
    this.quest = createQuestForSeed(this.seed, createRng(this.seed));
    this.world = generateWorld(this.seed, this.quest);
    this.gear = createInitialGear();
    this.screen = screen; // title | playing | pause | help | end
    this.regionId = 0;
    this.player = { x: Math.floor(MAP_COLS / 2), y: Math.floor(MAP_ROWS / 2) + 2 };
    this.hp = 24; this.maxHp = 24; this.stamina = 12; this.maxStamina = 12;
    this.turn = 1; this.noise = 0; this.hornCooldown = 0; this.callTurns = 0;
    this.encounter = null; this.banner = null; this.bannerTurns = 0;
    this.settled = false; this.outcome = null; this.cause = '';
    this.log = ['Dusk. The pass is nine regions deep.', 'Sound the Horn [C] if you dare.'];
    this.stats = { kills: 0, gearFound: 0, visited: new Set([0]), choices: { fight: 0, lure: 0, slip: 0 }, calls: 0, rests: 0 };
    this.trail = [];
    this.world.regions[0].visited = true;
    this.flash = 0; this.shake = 0; this.sight = 99;
    return this;
  }
  get regionState() { return this.world.regions[this.regionId]; }
  get region() { return REGION_DEFS[this.regionId]; }
  say(msg) { this.log.push(msg); if (this.log.length > 30) this.log.shift(); }
  setBanner(text, sub, turns = 4) { this.banner = { text, sub }; this.bannerTurns = turns; }

  damage(amount, cause) {
    this.hp -= amount; this.shake = Math.max(this.shake, amount >= 5 ? 6 : 3);
    if (this.hp <= 0) { this.hp = 0; this.endRun(false, cause); }
  }
  endRun(won, cause) {
    this.outcome = won ? 'victory' : 'death'; this.cause = cause; this.screen = 'end'; this.encounter = null;
  }
  score() {
    return this.stats.visited.size * 40 + this.stats.kills * 25 + this.stats.gearFound * 15
      + (this.settled ? 300 : 0) + (this.outcome === 'victory' ? 500 + this.hp * 10 : 0) - Math.floor(this.turn / 10);
  }

  // ---- THE CALL ----------------------------------------------------------
  soundHorn() {
    if (this.encounter || this.screen !== 'playing') return;
    if (this.hornCooldown > 0) { this.say(`The Horn is cooling (${this.hornCooldown} turns).`); return; }
    this.hornCooldown = 8; this.callTurns = 4; this.stats.calls++;
    const beasts = this.regionState.creatures;
    for (const c of beasts) { c.marked = 4; c.alert = 6; }
    this.noise = clamp(this.noise + 3, 0, 10);
    this.setBanner('THE MOUNTAIN ANSWERS', `True clue revealed. ${beasts.length} beast${beasts.length === 1 ? '' : 's'} turn toward you.`, 4);
    this.say(`You sound the Horn of Calling. ${beasts.length} beasts turn toward you.`);
    this.say(this.settled ? 'The clue arrow points home to Base Camp.' : 'The true clue direction burns gold.');
    this.endTurn();
  }

  // ---- movement ----------------------------------------------------------
  move(dx, dy) {
    if (this.screen !== 'playing' || this.encounter) return;
    const nx = this.player.x + dx, ny = this.player.y + dy;
    const g = tileAt(this.regionState, nx, ny);
    if (g === 'O') { // push a boulder to block the trail
      const bx = nx + dx, by = ny + dy, bg = tileAt(this.regionState, bx, by);
      if (isPassable(bg) && !this.creatureAt(bx, by)) {
        this.regionState.grid[ny][nx] = '.'; this.regionState.grid[by][bx] = 'O';
        this.say('You shove the boulder. The trail behind it is blocked.');
        this.player.x = nx; this.player.y = ny; this.afterStep(); return;
      }
      this.say('The boulder will not move that way.'); return;
    }
    if (g === '%') {
      if (this.gear.pick > 0) { this.gear.pick--; this.regionState.grid[ny][nx] = ':';
        this.say('Your Climbing Pick breaks the avalanche rubble.'); this.endTurn(); }
      else this.say('Avalanche rubble %. A Climbing Pick could break it.');
      return;
    }
    if (!isPassable(g)) { this.say(g === 'T' ? 'Pines block you.' : g === '^' ? 'Too steep. The peak refuses.' : 'Stone wall.'); return; }
    const foe = this.creatureAt(nx, ny);
    if (foe) { this.openEncounter(foe); return; }
    this.trail.push({ ...this.player, regionId: this.regionId });
    if (this.trail.length > 40) this.trail.shift();
    this.player.x = nx; this.player.y = ny;
    this.afterStep(g);
  }
  creatureAt(x, y) { return this.regionState.creatures.find((c) => c.x === x && c.y === y); }

  afterStep(g = tileAt(this.regionState, this.player.x, this.player.y)) {
    // Portal to a neighbouring region.
    if (g === '+') {
      const dir = Object.keys(DIRS).find((d) => { const p = portalSpot(d); return p.x === this.player.x && p.y === this.player.y; });
      const nextId = dir && this.regionState.links[dir];
      if (nextId !== undefined && nextId !== null) { this.enterRegion(nextId, OPPOSITE[dir]); this.endTurn(); return; }
    }
    // Gear gating: danger tiles hurt when the gating gear is missing.
    const gate = gatingFor(this.region, this.gear);
    if ((g === '!' || g === '~') && gate.gated && !gate.safe) {
      this.damage(2, `${this.region.danger} in ${this.region.name}, without ${this.region.needs.map(gearName).join(' or ')}`);
      this.say(`${this.region.danger} bites: -2 HP. You need ${this.region.needs.map(gearName).join(' or ')}.`);
      if (this.screen === 'end') return;
    } else if (g === '=' && this.gear.rope <= 0) {
      this.damage(2, 'The rope bridge, with no rope left'); this.say('The bridge sags: -2 HP. No rope left.');
      if (this.screen === 'end') return;
    }
    if (g === '?') this.say('A gear cache ?. Press G to take it.');
    if (g === '&') this.say('THE SUNKEN BELL. Press E to recover it.');
    if (g === '*' && this.quest.type === 'curse') this.say('A starving brazier *. Press E to light it.');
    this.stamina = clamp(this.stamina - (this.turn % 6 === 0 ? 1 : 0), 0, this.maxStamina);
    if (this.stamina === 0 && this.turn % 4 === 0) { this.damage(1, 'Exhaustion on the pass'); this.say('Exhausted: -1 HP. Rest [R] with a ration.'); }
    this.endTurn();
  }
  enterRegion(id, fromDir) {
    this.regionId = id;
    const p = portalSpot(fromDir);
    this.player.x = clamp(p.x + DIRS[OPPOSITE[fromDir]].x, 1, MAP_COLS - 2);
    this.player.y = clamp(p.y + DIRS[OPPOSITE[fromDir]].y, 1, MAP_ROWS - 2);
    if (tileAt(this.regionState, this.player.x, this.player.y) === '#') { this.player.x = Math.floor(MAP_COLS / 2); this.player.y = Math.floor(MAP_ROWS / 2); }
    this.regionState.visited = true; this.stats.visited.add(id);
    const gate = gatingFor(this.region, this.gear);
    this.say(`Region ${this.region.num}/9 — ${this.region.name}. ${this.region.danger}.`);
    if (gate.gated) this.say(gate.safe ? gate.label + '.' : gate.label + '!');
    if (this.settled && id === 0) { this.endRun(true, 'You came home alive, and the mountain let you.'); }
  }

  // ---- interact / pickup / rest -----------------------------------------
  interact() {
    if (this.screen !== 'playing' || this.encounter) return;
    const g = tileAt(this.regionState, this.player.x, this.player.y);
    const rs = this.regionState;
    if (g === '&' && rs.relic && !rs.relic.taken) {
      rs.relic.taken = true; rs.grid[this.player.y][this.player.x] = '.';
      this.quest.progress = 1; this.flash = 30;
      this.say('You lift the Sunken Bell. It rings once, by itself.');
      this.settleQuest(); this.endTurn(); return;
    }
    if (g === '*' && rs.shrine && !rs.shrine.lit) {
      rs.shrine.lit = true;
      if (this.gear.torch > 0) this.gear.torch--;
      this.say('The brazier catches. Flame stands up against the wind.');
      if (this.quest.type === 'curse') {
        this.quest.progress++;
        this.say(`Braziers lit: ${this.quest.progress}/3.`);
        if (this.quest.progress >= 3) this.settleQuest();
      } else { this.hp = clamp(this.hp + 3, 0, this.maxHp); this.say('Shrine warmth: +3 HP.'); }
      this.endTurn(); return;
    }
    if (g === '?') { this.pickup(); return; }
    if (this.region.biome === 'camp') { this.hp = clamp(this.hp + 2, 0, this.maxHp); this.stamina = this.maxStamina; this.say('Hearth rest: +2 HP, stamina full.'); this.endTurn(); return; }
    this.say('Nothing to use here. E works on &, * and ?.'); 
  }
  pickup() {
    if (this.screen !== 'playing' || this.encounter) return;
    const rs = this.regionState;
    const cache = rs.caches.find((c) => !c.taken && c.x === this.player.x && c.y === this.player.y);
    if (!cache) { this.say('No cache under your boots. Stand on ? first.'); return; }
    cache.taken = true; rs.grid[cache.y][cache.x] = '.';
    const total = grantGear(this.gear, cache.gearId); this.stats.gearFound++;
    this.say(`Gear found: ${gearName(cache.gearId)} (now ${total}). It gates danger ahead.`);
    this.endTurn();
  }
  rest() {
    if (this.screen !== 'playing' || this.encounter) return;
    if (this.gear.rations <= 0) { this.say('No rations left to rest on.'); return; }
    this.gear.rations--; this.stats.rests++;
    this.stamina = this.maxStamina; this.hp = clamp(this.hp + 2, 0, this.maxHp);
    this.say('You rest and eat. Stamina full, +2 HP. The mountain waits.');
    this.endTurn();
  }

  // ---- quest settle: THE PASS CHANGES ------------------------------------
  settleQuest() {
    if (this.settled) return;
    this.settled = true;
    this.world.changed = true;
    const cleared = [...this.stats.visited].filter((id) => id !== 0 && id !== this.regionId);
    this.world.changedIds = [...new Set([1, 3, 5, ...cleared.slice(0, 2)])];
    for (const id of this.world.changedIds) {
      const old = this.world.regions[id];
      const fresh = generateRegion(this.seed, id, this.quest, true);
      fresh.visited = old.visited; fresh.creatures = old.creatures; fresh.caches = old.caches;
      this.world.regions[id] = fresh;
    }
    migrateBeasts(this.world, cleared.length ? cleared : [1, 4]);
    this.setBanner('THE PASS HAS CHANGED', 'Avalanche seals the old trail. A shortcut opens. Beasts migrate. Snowstorm rising.', 6);
    this.say('THE PASS HAS CHANGED. The way back is not the way in.');
    this.say('Return to Base Camp (Region 1) alive to finish the run.');
  }

  // ---- encounters ---------------------------------------------------------
  openEncounter(creature) {
    const tactics = terrainTactics(this.regionState.grid, this.player, this.region, this.gear);
    this.encounter = { creature, tactics, choices: buildChoices(creature, tactics, this.gear, this.noise) };
    const t = CREATURE_TYPES[creature.glyph];
    this.say(tactics.dark ? 'Something blocks the trail in the dark...' : `A ${t.name} blocks the trail. Choose: 1, 2 or 3.`);
  }
  choose(index) {
    if (!this.encounter) return;
    const { creature, tactics, choices } = this.encounter;
    const choice = choices[index];
    if (!choice || !choice.enabled) { this.say('That choice is not open to you. Pick another.'); return; }
    const t = CREATURE_TYPES[creature.glyph];
    this.stats.choices[choice.id]++;
    this.encounter = null;
    if (choice.id === 'fight') {
      const bonus = (tactics.highGround ? 2 : 0) + (this.gear.pick > 0 ? 1 : 0) - (tactics.dark ? 2 : 0);
      const dealt = this.rng.int(4, 7) + bonus;
      creature.hp -= dealt;
      this.noise = clamp(this.noise + 2, 0, 10);
      if (creature.hp <= 0) {
        this.regionState.creatures = this.regionState.creatures.filter((c) => c !== creature);
        this.stats.kills++;
        this.say(`You drive off the ${t.name} (${dealt} dmg). Loot: ${t.loot}.`);
        if (creature.glyph === 'w' || creature.glyph === 'L') this.gear.rations = Math.min(9, this.gear.rations + (creature.glyph === 'L' ? 2 : 1));
        if (creature.glyph === 'Y') this.gear.torch = Math.min(9, this.gear.torch + 1);
        if (creature.glyph === 'b') this.gear.charm = Math.min(9, this.gear.charm + 1);
        if (creature.glyph === 'W') { this.quest.progress = 1; this.say('The White Wurm flees into the deep snow.'); this.settleQuest(); }
      } else {
        const hurt = Math.max(1, this.rng.int(t.dmg[0], t.dmg[1]) - (tactics.highGround ? 1 : 0) - (tactics.choke ? 1 : 0));
        this.say(`You hit the ${t.name} for ${dealt}. It answers: -${hurt} HP. (Its HP ${creature.hp}/${creature.maxHp})`);
        creature.alert = 5;
        this.damage(hurt, `The ${t.name} in ${this.region.name}`);
        if (this.screen !== 'end') this.openEncounter(creature);
        this.turn++; return;
      }
    } else if (choice.id === 'lure') {
      this.gear[t.lure]--; this.noise = clamp(this.noise - 1, 0, 10);
      creature.cooldown = 8; creature.alert = 0;
      creature.x = clamp(creature.x + (creature.x < this.player.x ? -6 : 6), 1, MAP_COLS - 2);
      creature.y = clamp(creature.y + (creature.y < this.player.y ? -3 : 3), 1, MAP_ROWS - 2);
      if (!isPassable(tileAt(this.regionState, creature.x, creature.y))) { creature.x = clamp(creature.x, 2, MAP_COLS - 3); creature.y = clamp(creature.y, 2, MAP_ROWS - 3); }
      this.say(`You spend ${t.lureLabel}. The ${t.name} takes it and leaves, quiet.`);
    } else { // slip past
      if (this.gear.boots > 0) {
        this.gear.boots = Math.max(0, this.gear.boots - 10);
        this.say(`Boots of Silence: you slip past the ${t.name}. It never knew.`);
      } else {
        this.noise = clamp(this.noise + 2, 0, 10); this.turn += 1;
        if (this.rng.chance(0.35 + this.noise * 0.02)) {
          const hurt = this.rng.int(2, 4);
          this.say(`Caught slipping past the ${t.name}: -${hurt} HP, and it knows your scent.`);
          creature.alert = 5; this.damage(hurt, `Caught by the ${t.name} in ${this.region.name}`);
        } else this.say(`You slip past the ${t.name}. Two turns, loud heart, noise rises.`);
      }
      creature.cooldown = 4;
      // step beyond the creature if the tile is free
      const dx = Math.sign(creature.x - this.player.x), dy = Math.sign(creature.y - this.player.y);
      const bx = creature.x + dx, by = creature.y + dy;
      if (isPassable(tileAt(this.regionState, bx, by)) && !this.creatureAt(bx, by)) { this.player.x = bx; this.player.y = by; }
    }
    this.endTurn();
  }

  // ---- turn engine ---------------------------------------------------------
  endTurn() {
    if (this.screen === 'end') return;
    this.turn++;
    if (this.hornCooldown > 0) this.hornCooldown--;
    if (this.callTurns > 0) this.callTurns--;
    if (this.bannerTurns > 0 && --this.bannerTurns === 0) this.banner = null;
    this.noise = clamp(this.noise - (this.turn % 5 === 0 ? 1 : 0), 0, 10);
    // Creatures move after you: alerted / called beasts converge.
    for (const c of this.regionState.creatures) {
      if (c.cooldown > 0) c.cooldown--;
      if (c.marked > 0) c.marked--;
      const d = dist(c, this.player);
      const hunting = c.alert > 0 || this.callTurns > 0 || d <= 5 || this.noise >= 6;
      if (!hunting || c.cooldown > 0) continue;
      if (c.alert > 0) c.alert--;
      const steps = c.glyph === 'b' ? 2 : 1;
      for (let s = 0; s < steps; s++) {
        const opts = Object.values(DIRS).map((v) => ({ x: c.x + v.x, y: c.y + v.y }))
          .filter((p) => isPassable(tileAt(this.regionState, p.x, p.y)) && !this.creatureAt(p.x, p.y)
            && !(p.x === this.player.x && p.y === this.player.y))
          .sort((a, b) => dist(a, this.player) - dist(b, this.player));
        if (opts.length && dist(opts[0], this.player) < dist(c, this.player)) { c.x = opts[0].x; c.y = opts[0].y; }
      }
    }
    // A beast beside you blocks the trail.
    if (!this.encounter && this.screen === 'playing') {
      const near = this.regionState.creatures.find((c) => c.cooldown <= 0 && dist(c, this.player) <= 1);
      if (near) this.openEncounter(near);
    }
    // Snowstorm on the return: sight shrinks (render reads this).
    this.sight = this.settled ? 9 : (this.region.biome === 'cave' && this.gear.lantern <= 0 ? 5 : 99);
  }
}
