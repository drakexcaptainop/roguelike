import { distance } from '../../engine/math.js';
import { burstTargets, define, hit, removeStatus, shot, status, ward } from './combat.js';

const card = define('common');

export const commonAbilities = [
  card('suture-shot', 'Suture Shot', '⟡', 'PHYSICAL', 3.6, 'Fire a fast shot with long reach.',
    { damage: { label: 'Damage', values: [32, 44, 56] } },
    ({ game, caster, angle, stats }) =>
      shot(game, caster, angle, 'PHYSICAL', 940, 570, stats.damage)),
  card('rivet-arc', 'Rivet Arc', '⌒', 'PHYSICAL', 4.2, 'Sweep a wide arc and inflict Bleed.',
    { damage: { label: 'Damage', values: [27, 36, 45] },
      bleed: { label: 'Bleed damage per tick', values: [4, 5, 6] } },
    ({ game, caster, angle, stats }) =>
      game.arc(caster, angle, {
        range: 120, spread: 1.7, type: 'PHYSICAL', damage: stats.damage,
        status: status('bleed', 3, stats.bleed)
      })),
  card('chalk-fan', 'Chalk Fan', '◢', 'PHYSICAL', 4.5, 'Sunder the armor of enemies in a cone.',
    { damage: { label: 'Damage', values: [12, 18, 24] },
      sunder: { label: 'Armor reduction', values: [12, 18, 24] } },
    ({ game, caster, angle, stats }) =>
      game.arc(caster, angle, {
        range: 235, spread: 1.1, type: 'PHYSICAL', damage: stats.damage,
        status: status('sunder', 4, stats.sunder)
      })),
  card('wick-dart', 'Wick Dart', '✷', 'MAGICAL', 3.8, 'Fire a dart that leaves the target burning.',
    { damage: { label: 'Damage', values: [19, 26, 33] },
      burn: { label: 'Burn damage per tick', values: [4, 5, 6] } },
    ({ game, caster, angle, stats }) =>
      shot(game, caster, angle, 'MAGICAL', 770, 430, stats.damage, {
        status: status('burn', 2, stats.burn)
      })),
  card('rime-seed', 'Rime Seed', '❄', 'MAGICAL', 4.7, 'Burst a frost seed and Slow enemies near the cursor.',
    { damage: { label: 'Damage', values: [18, 24, 30] },
      slow: { label: 'Slow duration', values: [2, 2.5, 3], unit: 's' } },
    ({ game, caster, aim, stats }) =>
      game.burst(caster, game.limitTarget(caster, aim, 290), {
        radius: 78, type: 'MAGICAL', damage: stats.damage,
        status: status('slow', stats.slow)
      })),
  card('salt-stamp', 'Salt Stamp', '✣', 'PURE', 5.8, 'Strike and Mark nearby enemies.',
    { damage: { label: 'Damage', values: [19, 25, 31] } },
    ({ game, caster, stats }) =>
      game.burst(caster, caster, {
        radius: 81, type: 'PURE', damage: stats.damage, status: status('mark', 3)
      })),
  card('kite-cord', 'Kite Cord', '⤺', 'PHYSICAL', 5.2, 'Fire a tether that Slows and pulls its first target.',
    { damage: { label: 'Damage', values: [14, 20, 26] },
      slow: { label: 'Slow duration', values: [1.6, 2, 2.4], unit: 's' } },
    ({ game, caster, angle, stats }) =>
      shot(game, caster, angle, 'PHYSICAL', 670, 375, stats.damage, {
        status: status('slow', stats.slow),
        onHit: ({ target }) => {
          if (target.hp <= 0) return;
          const gap = distance(caster, target) - caster.radius - target.radius;
          if (gap > 0) game.pull(target, caster, Math.min(50, gap));
        }
      })),
  card('field-dressing', 'Field Dressing', '✚', null, 12, 'Restore health once per second for three seconds.',
    { heal: { label: 'Healing per tick', values: [7, 10, 13] },
      duration: { label: 'Healing duration', values: 3, unit: 's' } },
    ({ game, caster, stats }) =>
      game.applyStatus(caster, 'field-dressing', stats.duration, { power: stats.heal })),
  card('rowan-plate', 'Rowan Plate', '⬢', null, 8.5, 'Gain a Ward for three seconds.',
    { ward: { label: 'Ward', values: [18, 25, 32] } },
    ({ game, caster, stats }) => ward(game, caster, 3, stats.ward)),
  card('gutter-vane', 'Gutter Vane', '⤴', null, 7, 'Gain Haste for a short time.',
    { haste: { label: 'Move speed bonus', values: [0.25, 0.32, 0.40], unit: '%' } },
    ({ game, caster, stats }) =>
      game.applyStatus(caster, 'haste', 2.5, { power: stats.haste })),
  card('clean-chime', 'Clean Chime', '◇', null, 9, 'Remove Burn, Bleed and Slow, then gain a light Ward.',
    { ward: { label: 'Ward', values: [9, 14, 19] } },
    ({ game, caster, stats }) => {
      for (const id of ['burn', 'bleed', 'slow']) removeStatus(game, caster, id);
      ward(game, caster, 2, stats.ward);
    }),
  card('bumper-coil', 'Bumper Coil', '◎', 'PHYSICAL', 5.7, 'Strike nearby enemies and push them outward.',
    { damage: { label: 'Damage', values: [15, 21, 27] },
      push: { label: 'Knockback', values: [65, 80, 95] } },
    ({ game, caster, angle, stats }) => {
      for (const target of burstTargets(game, caster, caster, 105, 'PHYSICAL')) {
        hit(game, caster, target, stats.damage, 'PHYSICAL');
        if (target.hp <= 0) continue;
        const from = distance(caster, target) > 0 ? caster : {
          x: caster.x - Math.cos(angle), y: caster.y - Math.sin(angle)
        };
        game.knockback(target, from, stats.push);
      }
    })
];
