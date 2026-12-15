// Hard but fair: the numbers the balance script checks (docs/design/world/17-enemy-overhaul.md, section 1).
// dangerScale is what `Game.createEnemy` applies to every ordinary enemy in a room of that danger.
export const dangerScale = danger => {
  const d = Math.max(1, danger);
  return { hp: .86 + (d - 1) * .16, damage: .88 + (d - 1) * .12 };
};

// Share of a starting hero's health that one basic hit should take, by land.
export const HIT_TARGET = Object.freeze({
  meadows: .12, whisperwood: .15, rootways: .15, lagoon: .15, archive: .18, gallowmere: .18, cellars: .22 });
export const HEAVY = 1.5;
// Health multiplier over the old roster. The danger scale on top (x.86 in danger 1 up to x1.34 in danger 4) already
// compounds, so the late lands need a smaller factor to hold the 25-35 s kill-time band; see the balance table.
export const HP_MULT = Object.freeze({
  meadows: 1.5, whisperwood: 1.35, rootways: 1.35, lagoon: 1.3, archive: 1.6, gallowmere: 1.15, cellars: 1.05 });
export const LAND_DANGER = Object.freeze({
  meadows: 1, whisperwood: 2, rootways: 2, lagoon: 2, archive: 3, gallowmere: 3, cellars: 4 });
export const REGION_LAND = Object.freeze({
  'marmalade-meadows': 'meadows', whisperwood: 'whisperwood', rootways: 'rootways', 'drowned-lagoon': 'lagoon',
  'sunken-archive': 'archive', gallowmere: 'gallowmere', 'bone-cellars': 'cellars' });

// Average over the four classes (hp 104.5, about 12% physical and 14% magical mitigation).
const AVERAGE_HP = 104.5, AVERAGE_PASS = .87;

// Base damage (before the danger scale) that makes one basic hit take `HIT_TARGET[land]` of a hero.
export function hitDamage(land, { heavy = false } = {}) {
  return Math.round(HIT_TARGET[land] * AVERAGE_HP / AVERAGE_PASS / dangerScale(LAND_DANGER[land]).damage * (heavy ? HEAVY : 1) * 10) / 10;
}
