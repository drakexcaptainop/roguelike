import { distance } from '../../engine/math.js';
import { arm } from './buffs.js';
import { arcTargets, burstTargets, define, hit, position, removeStatus, shot, status, ward } from './combat.js';

const card = define('rare');

export const rareAbilities = [
  card('hush-bolt', 'Hush Bolt', '◍', 'MAGICAL', 5, 'Fire a bolt that Silences the target.',
    { damage: { label: 'Damage', values: [31, 41, 51] } },
    ({ game, caster, angle, stats }) =>
      shot(game, caster, angle, 'MAGICAL', 680, 460, stats.damage, {
        radius: 9, color: '#a6adff', status: status('silence', 3)
      })),
  card('buckle-shear', 'Buckle Shear', '✂', 'PHYSICAL', 5.8, 'A cleaving strike deals bonus damage and inflicts Bleed against Sundered enemies.',
    { damage: { label: 'Damage', values: [28, 38, 48] },
      bonus: { label: 'Bonus against Sundered enemies', values: [15, 19, 23] },
      bleed: { label: 'Bleed damage per tick', values: [4, 5, 6] } },
    ({ game, caster, angle, stats }) => {
      const base = stats.damage;
      for (const target of arcTargets(game, caster, position(caster), angle, 134, 1.05, 'PHYSICAL')) {
        const sundered = target.statuses.has('sunder');
        const damage = base + (sundered ? stats.bonus : 0);
        const bleed = sundered ? status('bleed', 3, stats.bleed) : undefined;
        hit(game, caster, target, damage, 'PHYSICAL', bleed);
      }
    }),
  card('glass-nettle', 'Glass Nettle', '♢', 'MAGICAL', 5.4, 'Fire a spell that Dulls the target’s magical resistance.',
    { damage: { label: 'Damage', values: [18, 26, 34] },
      dull: { label: 'Magic resist reduction', values: [18, 24, 30] } },
    ({ game, caster, angle, stats }) =>
      shot(game, caster, angle, 'MAGICAL', 700, 420, stats.damage, {
        status: status('dull', 4, stats.dull)
      })),
  card('spore-lamp', 'Spore Lamp', '❋', 'MAGICAL', 7.8, 'Place a lamp that damages and Slows enemies with four pulses.',
    { damage: { label: 'Damage per pulse', values: [7, 10, 13] } },
    ({ game, caster, aim, stats }) =>
      game.zone(caster, game.limitTarget(caster, aim, 290), {
        radius: 91, duration: 3, interval: 0.75, affects: 'enemies', type: 'MAGICAL',
        damage: stats.damage, status: status('slow', 0.9), kind: 'spore-lamp', color: '#b9ed86'
      })),
  card('velvet-snag', 'Velvet Snag', '⨯', 'MAGICAL', 6.8, 'Fire a bolt that Roots the target.',
    { damage: { label: 'Damage', values: [24, 32, 40] },
      root: { label: 'Root duration', values: [1.3, 1.6, 1.9], unit: 's' } },
    ({ game, caster, angle, stats }) =>
      shot(game, caster, angle, 'MAGICAL', 640, 380, stats.damage, {
        status: status('root', stats.root)
      })),
  card('splitting-pebble', 'Splitting Pebble', '⋔', 'PHYSICAL', 5.6, 'Fire a shot that splits into two shards on impact.',
    { damage: { label: 'Impact damage', values: [27, 36, 45] },
      shard: { label: 'Damage per shard', values: [15, 21, 27] } },
    ({ game, caster, angle, stats }) =>
      shot(game, caster, angle, 'PHYSICAL', 710, 390, stats.damage, {
        onHit: ({ target, projectile }) => {
          const hitTargets = new Set([target]);
          const origin = position(projectile ?? target);
          for (const offset of [-0.48, 0.48]) {
            const shard = shot(game, caster, (projectile?.angle ?? angle) + offset, 'PHYSICAL', 710, 200,
              stats.shard, { origin });
            if (shard) shard.hit = hitTargets;
          }
        }
      })),
  card('flood-hook', 'Flood Hook', '↣', 'PHYSICAL', 7.6, 'Strike a group and pull the survivors toward the center.',
    { damage: { label: 'Damage', values: [16, 23, 30] } },
    ({ game, caster, aim, stats }) => {
      const center = game.limitTarget(caster, aim, 310);
      for (const target of burstTargets(game, caster, center, 116, 'PHYSICAL')) {
        hit(game, caster, target, stats.damage, 'PHYSICAL');
        const gap = distance(target, center) - 18;
        if (target.hp > 0 && gap > 0) game.pull(target, center, Math.min(82, gap));
      }
    }),
  card('brass-meter', 'Brass Meter', '⦿', 'MAGICAL', 7, 'Charge your weapon so its next hits deal extra magical damage.',
    { hits: { label: 'Charged hits', values: [2, 3, 4] },
      damage: { label: 'Bonus damage per charged hit', values: 11 } },
    ({ game, caster, stats }) => {
      let charges = stats.hits;
      arm(game, caster, 'brass-meter', 4, {
        damage: ({ source, target, amount, weapon, attack, secondary }, stop) => {
          if (source !== caster || !weapon || !(amount > 0) || secondary) return;
          if (attack && attack.brassMeterSpent) return;
          if (attack) attack.brassMeterSpent = true;
          if (--charges === 0) stop();
          hit(game, caster, target, stats.damage, 'MAGICAL', undefined, { secondary: true });
        }
      });
    }),
  card('tally-seal', 'Tally Seal', '✥', 'PURE', 6.6, 'Strike and Mark enemies near the cursor.',
    { damage: { label: 'Damage', values: [15, 21, 27] } },
    ({ game, caster, aim, stats }) =>
      game.burst(caster, game.limitTarget(caster, aim, 315), {
        radius: 90, type: 'PURE', damage: stats.damage, status: status('mark', 5)
      })),
  card('kiln-pinch', 'Kiln Pinch', '✺', 'MAGICAL', 6.8, 'Consume Burn for bonus damage and Dull the survivors.',
    { damage: { label: 'Damage', values: [22, 30, 38] },
      bonus: { label: 'Bonus on consumed Burn', values: [20, 26, 32] } },
    ({ game, caster, aim, stats }) => {
      const center = game.limitTarget(caster, aim, 305);
      for (const target of burstTargets(game, caster, center, 86, 'MAGICAL')) {
        const burned = removeStatus(game, target, 'burn');
        const damage = stats.damage + (burned ? stats.bonus : 0);
        hit(game, caster, target, damage, 'MAGICAL');
        if (burned && target.hp > 0) game.applyStatus(target, 'dull', 3, { source: caster, power: 14 });
      }
    }),
  card('fencers-receipt', 'Fencer’s Receipt', '‡', 'PURE', 5.6, 'Fire a shot that consumes Mark for bonus pure damage.',
    { damage: { label: 'Damage', values: [16, 22, 28] },
      bonus: { label: 'Bonus on consumed Mark', values: [14, 19, 24] } },
    ({ game, caster, angle, stats }) =>
      shot(game, caster, angle, 'PURE', 830, 390, stats.damage, {
        beforeHit: ({ target, damage }) => damage +
          (removeStatus(game, target, 'mark') ? stats.bonus : 0)
      })),
  card('piton-relay', 'Piton Relay', '⤊', null, 8.8, 'Gain a Ward and shorten your remaining dash cooldown.',
    { ward: { label: 'Ward', values: [12, 17, 22] },
      reduction: { label: 'Remaining dash cooldown removed', values: [0.9, 1.2, 1.5], unit: 's' } },
    ({ game, caster, stats }) => {
      ward(game, caster, 2.5, stats.ward);
      caster.dashTimer = Math.max(0, caster.dashTimer - stats.reduction);
    })
];
