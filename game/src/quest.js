// quest.js — one quest per seed plus its true clue. One job: quest data.
import { REGION_DEFS, directionBetween } from './regions.js';

export const QUEST_TYPES = { RELIC: 'relic', CURSE: 'curse', BEAST: 'beast' };

export function createQuestForSeed(seed, rng) {
  // Seed 7 is the cover seed: the Sunken Bell sleeping in the Frozen Lake.
  const kind = seed === 7 ? 0 : (seed + rng.int(0, 2)) % 3;
  if (kind === 0) {
    const target = seed === 7 ? 2 : rng.pick([2, 5, 8]);
    const r = REGION_DEFS[target];
    return {
      type: 'relic', name: 'Recover the Sunken Bell', targetRegionId: target,
      targetLabel: `the Sunken Bell (&) — Region ${r.num}`,
      clue: `The bell sleeps where the ${r.name.toLowerCase()} meets the pines — Region ${r.num}, ${r.name}.`,
      objective: 'Stand on & and press E, then return to Base Camp.',
      progress: 0, goal: 1, progressLabel: 'Bell recovered',
    };
  }
  if (kind === 1) {
    return {
      type: 'curse', name: 'Break the Curse of Three Flames', targetRegionId: 4,
      targetLabel: 'three shrine braziers (*)',
      clue: 'Three braziers starve for flame — Shrine Rise, Dark Caves, Summit Altar.',
      objective: 'Light all 3 braziers (*) with E, then return to Base Camp.',
      progress: 0, goal: 3, progressLabel: 'Braziers lit',
      brazierRegions: [4, 6, 8],
    };
  }
  return {
    type: 'beast', name: 'Drive Out the White Wurm', targetRegionId: 7,
    targetLabel: 'the White Wurm (W) — Region 8',
    clue: 'The White Wurm coils where old bones whiten the snow — Region 8, Wurm Den.',
    objective: 'Face the Wurm (W) and drive it out, then return to Base Camp.',
    progress: 0, goal: 1, progressLabel: 'Wurm driven out',
  };
}
export function clueCompass(quest, currentRegionId, settled) {
  if (settled) return `RETURN: Base Camp lies ${directionBetween(currentRegionId, 0)} of you.`;
  const d = directionBetween(currentRegionId, quest.targetRegionId);
  return d === 'here' ? 'TRUE CLUE: the target is in THIS region.' : `TRUE CLUE points ${d.toUpperCase()}.`;
}
