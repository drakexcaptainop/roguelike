import { distance } from '../../engine/math.js';
import { arm } from './buffs.js';
import { arcTargets, burstTargets, damageTargets, define, delayedImpact, hit, position, removeStatus, status } from './combat.js';

const card = define('legendary');
const noonStatuses = ['burn', 'bleed', 'slow', 'sunder', 'dull', 'mark'];
const afterlightImpacts = new WeakMap();

export function finishAfterlight(dash) {
  const impact = afterlightImpacts.get(dash);
  afterlightImpacts.delete(dash);
  impact?.();
}

export const legendaryAbilities = [
  card('hollow-noon', 'Hollow Noon', '◎', 'PURE', 14, 'Detonate a seal. Enemies with two of Burn, Bleed, Slow, Sunder, Dull or Mark take double damage.',
    { damage: { label: 'Damage before status bonus', values: [30, 40, 50] } },
    ({ game, caster, aim, stats }) => {
      const center = game.limitTarget(caster, aim, 310);
      const radius = 122;
      const damage = stats.damage;
      delayedImpact(game, caster, { ...center, shape: 'circle', radius }, 0.8, 'PURE', 'hollow-noon', () => {
        for (const target of burstTargets(game, caster, center, radius, 'PURE')) {
          const setup = noonStatuses.filter(id => target.statuses.has(id)).length >= 2;
          hit(game, caster, target, setup ? damage * 2 : damage, 'PURE');
        }
      });
    }),
  card('debt-orchard', 'Debt Orchard', '❉', 'MAGICAL', 13, 'Spend health to burn a group and heal for up to four kills.',
    { damage: { label: 'Damage', values: [34, 46, 58] },
      burn: { label: 'Burn damage per tick', values: [7, 9, 11] },
      heal: { label: 'Healing per kill, up to four', values: 6 },
      cost: { label: 'Health cost', values: 12 } },
    ({ game, caster, aim, stats }) => {
      if (caster.hp < stats.cost + 1) return false;
      caster.hp -= stats.cost;
      const center = game.limitTarget(caster, aim, 300);
      const damage = stats.damage;
      const power = stats.burn;
      let kills = 0;
      const rewardKill = () => {
        if (kills >= 4) return;
        kills++;
        game.heal(caster, stats.heal);
      };
      for (const target of burstTargets(game, caster, center, 116, 'MAGICAL')) {
        if (target.hp <= 0) continue;
        const hp = target.hp;
        const amount = hit(game, caster, target, damage, 'MAGICAL');
        if (amount >= hp) rewardKill();
        else if (amount > 0 && target.hp > 0) {
          game.applyStatus(target, 'burn', 2.5, { source: caster, power, data: { rewardKill } });
        }
      }
    }),
  card('quiet-avalanche', 'Quiet Avalanche', '◬', 'PHYSICAL', 12, 'After a short delay, damage and Root enemies in a wide cone.',
    { root: { label: 'Root duration', values: [1.8, 2.1, 2.4], unit: 's' },
      damage: { label: 'Damage', values: [51, 68, 85] } },
    ({ game, caster, angle, stats }) => {
      const origin = position(caster);
      const radius = 230;
      const spread = 1.8;
      delayedImpact(game, caster, { ...origin, shape: 'cone', angle, radius, spread },
        0.45, 'PHYSICAL', 'quiet-avalanche', () => {
          const root = status('root', stats.root);
          for (const target of arcTargets(game, caster, origin, angle, radius, spread, 'PHYSICAL')) {
            hit(game, caster, target, stats.damage, 'PHYSICAL', root);
          }
        });
    }),
  card('moth-parliament', 'Moth Parliament', '✥', 'MAGICAL', 11, 'Consume nearby Marks to strike selected enemies and damage their neighbors.',
    { targets: { label: 'Maximum marked targets', values: [3, 4, 5] },
      splash: { label: 'Splash damage', values: [11, 15, 19] },
      damage: { label: 'Damage to marked enemies', values: [39, 51, 63] } },
    ({ game, caster, aim, stats }) => {
      const selected = damageTargets(game, caster, caster)
        .filter(target => target.statuses.has('mark') && distance(caster, target) <= 460)
        .sort((a, b) => distance(aim, a) - distance(aim, b) || a.entityId - b.entityId)
        .slice(0, stats.targets);
      if (!selected.length) return false;
      const struck = [];
      const immune = new Set(selected);
      const splash = stats.splash;
      for (const target of selected) {
        const center = position(target);
        removeStatus(game, target, 'mark');
        if (hit(game, caster, target, stats.damage, 'MAGICAL') > 0) struck.push(center);
      }
      for (const center of struck) {
        for (const target of burstTargets(game, caster, center, 65, 'MAGICAL', '#d9acff')) {
          if (immune.has(target)) continue;
          immune.add(target);
          hit(game, caster, target, splash, 'MAGICAL', undefined, { secondary: true });
        }
      }
    }),
  card('afterlight-engine', 'Afterlight Engine', '⚙', 'MAGICAL', 15, 'For six seconds, your next two dashes end with a burning blast.',
    { damage: { label: 'Damage per dash', values: [32, 44, 56] },
      burn: { label: 'Burn damage per tick', values: [5, 6, 7] } },
    ({ game, caster, stats }) => {
      let charges = 2;
      arm(game, caster, 'afterlight-engine', 6, {
        dash: ({ player }, stop) => {
          if (player !== caster || !player.dash) return;
          afterlightImpacts.set(player.dash, () => game.burst(caster, caster, {
            radius: 110, damage: stats.damage, type: 'MAGICAL', kind: 'afterlight-engine',
            color: '#eab0ff', status: status('burn', 2, stats.burn)
          }));
          if (--charges === 0) stop();
        }
      });
    }),
  card('starfall', 'Starfall', '✦', 'PURE', 8, 'Strike a wide area with pure damage.',
    { damage: { label: 'Damage', values: [54, 72, 90] } },
    ({ game, caster, aim, stats }) =>
      game.burst(caster, game.limitTarget(caster, aim, 380), {
        radius: 125, damage: stats.damage, type: 'PURE', kind: 'starfall'
      }))
];
