// random.js — seeded PRNG (mulberry32). One job: reproducible randomness.
export function normalizeSeed(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return (Math.floor(Math.abs(raw)) || 7) >>> 0;
  const s = String(raw ?? '7').trim() || '7';
  if (/^\d+$/.test(s)) return (parseInt(s, 10) || 7) >>> 0;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) || 7;
}
export function createRng(seed) {
  let state = normalizeSeed(seed);
  const next = () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle: (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
  };
}
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
