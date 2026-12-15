export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
export const direction = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);

export function randomSource(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function weightedPick(table, random) {
  const total = table.reduce((sum, row) => sum + Math.max(0, row.weight), 0);
  if (!total) return null;
  let roll = random() * total;
  for (const row of table) {
    roll -= Math.max(0, row.weight);
    if (roll < 0) return row.value;
  }
  return null;
}
