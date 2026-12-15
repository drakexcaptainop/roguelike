import { droppableAbilities } from './droppable/index.js';

import { rankedAbility } from './ability-ranks.js';

const define = (id, name, icon, rarity, ...details) => rankedAbility(rarity, id, name, icon, ...details);

export const abilities = [
  define('crescent-cut', 'Crescent Cut', '☾', 'common', 'PHYSICAL', 3.4, 'Sweep a wide arc with both blades.',
    { damage: { label: 'Damage', values: [41, 55, 69] } },
    ({ game, caster, angle, stats }) =>
      game.arc(caster, angle, { range: 146, spread: 1.25, damage: stats.damage,
        type: 'PHYSICAL', kind: 'crescent-cut' })),
  define('needle-rush', 'Needle Rush', '➶', 'rare', 'PHYSICAL', 5.8, 'Throw three needles that slow enemies.',
    { damage: { label: 'Damage per needle', values: [19, 26, 33] } },
    ({ game, caster, angle, stats }) => {
      for (const offset of [-0.16, 0, 0.16]) {
        game.fire(caster, angle + offset, { speed: 800, range: 410, damage: stats.damage,
          type: 'PHYSICAL', color: '#7ff0c0', kind: 'needle-rush', status: { id: 'slow', duration: 2 } });
      }
    }),
  define('sun-lance', 'Sun Lance', '☀', 'rare', 'PURE', 5.4, 'Send a piercing lance through a line of foes.',
    { damage: { label: 'Damage', values: [35, 48, 61] } },
    ({ game, caster, angle, stats }) =>
      game.fire(caster, angle, { speed: 690, range: 520, radius: 12, pierce: true,
        damage: stats.damage, type: 'PURE', color: '#fff3a1', kind: 'sun-lance' })),
  define('vigil', 'Vigil', '✧', 'common', null, 10, 'Restore health and gain a brief ward.',
    { heal: { label: 'Healing', values: [23, 32, 41] },
      ward: { label: 'Ward', values: [12, 17, 22] } },
    ({ game, caster, stats }) => {
      game.heal(caster, stats.heal);
      game.applyStatus(caster, 'shield', 3, { source: caster, power: stats.ward });
      game.effect('vigil', { x: caster.x, y: caster.y, radius: 55, color: '#ffe69a' });
    }),
  define('cinder-bloom', 'Cinder Bloom', '✹', 'common', 'MAGICAL', 5.1, 'Scorch enemies around the cursor and leave them burning.',
    { damage: { label: 'Damage', values: [25, 34, 43] },
      burn: { label: 'Burn damage per tick', values: [6, 7, 8] } },
    ({ game, caster, aim, stats }) => {
      const center = game.limitTarget(caster, aim, 300);
      game.burst(caster, center, { radius: 100, damage: stats.damage, type: 'MAGICAL',
        color: '#f48ca9', kind: 'cinder-bloom', status: { id: 'burn', power: stats.burn, duration: 2 } });
    }),
  define('blood-pact', 'Blood Pact', '♦', 'rare', null, 9, 'Recover health from damage you deal for five seconds.',
    { lifesteal: { label: 'Damage recovered as HP', values: [0.36, 0.48, 0.60], unit: '%' } },
    ({ game, caster, stats }) => {
      game.applyStatus(caster, 'lifesteal', 5, { source: caster, power: stats.lifesteal });
      game.effect('blood-pact', { x: caster.x, y: caster.y, radius: 48, color: '#f192be' });
    }),
  define('root-ring', 'Root Ring', '❋', 'common', 'MAGICAL', 5, 'Roots erupt around you, damaging and slowing foes.',
    { damage: { label: 'Damage', values: [28, 38, 48] } },
    ({ game, caster, stats }) =>
      game.burst(caster, caster, { radius: 142, damage: stats.damage, type: 'MAGICAL',
        color: '#b9ed86', kind: 'root-ring', status: { id: 'slow', duration: 3 } })),
  define('briar-hide', 'Briar Hide', '⬢', 'rare', null, 9.5, 'Gain a strong ward for four seconds.',
    { ward: { label: 'Ward', values: [28, 38, 48] } },
    ({ game, caster, stats }) => {
      game.applyStatus(caster, 'shield', 4, { source: caster, power: stats.ward });
      game.effect('briar-hide', { x: caster.x, y: caster.y, radius: 42, color: '#bcdf7b' });
    }),
  ...droppableAbilities
];
