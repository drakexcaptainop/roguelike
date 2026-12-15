import { distance } from '../../engine/math.js';
import { arm } from './buffs.js';
import {
  burstTargets, define, delayedImpact, hit, lineTargets, position, removeStatus, shot, status, ward
} from './combat.js';

const card = define('epic');
const gatehouses = new WeakMap();

function placeGatehouse(game, caster, center, protection) {
  gatehouses.get(caster)?.cancel();
  const radius = 91;
  const duration = 3;
  const source = 'gatehouse';
  const room = game.room;
  let removeArmor;
  let removeResist;
  const updateProtection = () => {
    if (distance(center, caster) <= radius) {
      if (!removeArmor) {
        removeArmor = game.modify(caster, 'armor', { add: protection, duration, source });
        removeResist = game.modify(caster, 'resist', { add: protection, duration, source });
      }
    } else {
      removeArmor?.();
      removeResist?.();
      removeArmor = removeResist = undefined;
    }
  };
  const slow = targets => {
    for (const target of targets) game.applyStatus(target, 'slow', 0.25, { source: caster });
  };
  const zone = game.zone(caster, center, {
    radius, duration, color: '#9cc9e5', kind: 'gatehouse',
    onTick({ targets }) {
      updateProtection();
      slow(targets);
    }
  });
  if (!zone) return false;
  const cancelExpiry = game.schedule(duration, cleanUp);
  const offRoom = game.on('room', () => {
    if (game.room !== room) cleanUp();
  });
  const offMode = game.on('mode', ({ mode }) => {
    if (['select', 'dead', 'victory'].includes(mode)) cleanUp();
  });
  function cleanUp() {
    zone.cancel?.();
    removeArmor?.();
    removeResist?.();
    cancelExpiry();
    offRoom();
    offMode();
    gatehouses.delete(caster);
  }
  gatehouses.set(caster, { cancel: cleanUp });
  updateProtection();
  slow(game.targets(caster).filter(target => distance(center, target) <= radius + target.radius));
  return true;
}

export const epicAbilities = [
  card('bellbreak', 'Bellbreak', '◉', 'PHYSICAL', 7, 'Strike a group and briefly Stun survivors.',
    { damage: { label: 'Damage', values: [42, 55, 68] } },
    ({ game, caster, aim, stats }) =>
      game.burst(caster, game.limitTarget(caster, aim, 310), {
        radius: 91, type: 'PHYSICAL', damage: stats.damage, status: status('stun', 1.05)
      })),
  card('ashen-wheel', 'Ashen Wheel', '☼', 'MAGICAL', 7.2, 'Send eight burning rays in every direction.',
    { damage: { label: 'Damage per ray', values: [23, 30, 37] },
      burn: { label: 'Burn damage per tick', values: 5 } },
    ({ game, caster, angle, stats }) => {
      for (let ray = 0; ray < 8; ray++) {
        shot(game, caster, angle + ray * Math.PI / 4, 'MAGICAL', 420, 360, stats.damage, {
          radius: 8, kind: 'ashen-wheel', color: '#fda67d', status: status('burn', 2, stats.burn)
        });
      }
    }),
  card('gatehouse', 'Gatehouse', '▣', null, 10, 'Place a circle that Slows enemies and raises your defenses while inside.',
    { protection: { label: 'Armor and magic resist', values: [18, 24, 30] } },
    ({ game, caster, aim, stats }) =>
      placeGatehouse(game, caster, game.limitTarget(caster, aim, 220), stats.protection)),
  card('wax-orchard', 'Wax Orchard', '❂', 'PHYSICAL', 8.2, 'Consume every Bleed stack on enemies in an area for bonus damage.',
    { damage: { label: 'Damage', values: [25, 34, 43] },
      bonus: { label: 'Damage per Bleed stack', values: [9, 12, 15] } },
    ({ game, caster, aim, stats }) => {
      const center = game.limitTarget(caster, aim, 285);
      for (const target of burstTargets(game, caster, center, 108, 'PHYSICAL')) {
        const bleed = removeStatus(game, target, 'bleed');
        const stacks = bleed ? (bleed.stacks?.length ?? 1) : 0;
        hit(game, caster, target, stats.damage + stacks * stats.bonus, 'PHYSICAL');
      }
    }),
  card('thresh-line', 'Thresh Line', '⫶', 'PHYSICAL', 8, 'After a short delay, strike and Sunder enemies along a line.',
    { damage: { label: 'Damage', values: [55, 72, 89] } },
    ({ game, caster, angle, stats }) => {
      const origin = position(caster);
      const length = 390;
      const width = 72;
      delayedImpact(game, caster, { ...origin, shape: 'line', angle, length, width },
        0.4, 'PHYSICAL', 'thresh-line', () => {
          for (const target of lineTargets(game, caster, origin, angle, length, width, 'PHYSICAL')) {
            hit(game, caster, target, stats.damage, 'PHYSICAL', status('sunder', 4, 20));
          }
        });
    }),
  card('hourglass-graft', 'Hourglass Graft', '⌛', null, 14, 'Heal and shorten the cooldown of the next different ability you cast within five seconds.',
    { heal: { label: 'Healing', values: [12, 17, 22] },
      reduction: { label: 'Next ability cooldown reduction', values: [0.3, 0.4, 0.5], unit: '%' } },
    ({ game, caster, stats, ability }) => {
      game.heal(caster, stats.heal);
      arm(game, caster, 'hourglass-graft', 5, {
        cast: (event, stop) => {
          if (event.caster !== caster || event.ability.id === (ability?.id ?? 'hourglass-graft')) return;
          const slot = caster.slots.find(candidate => candidate?.id === event.ability.id);
          if (!slot) return;
          slot.remaining *= 1 - stats.reduction;
          stop();
        }
      });
    }),
  card('due-harvest', 'Due Harvest', '✜', 'MAGICAL', 8.7, 'Damage a group and heal for up to three enemies killed.',
    { damage: { label: 'Damage', values: [30, 40, 50] },
      heal: { label: 'Healing per kill, up to three', values: [5, 7, 9] } },
    ({ game, caster, aim, stats }) => {
      const center = game.limitTarget(caster, aim, 320);
      let kills = 0;
      for (const target of burstTargets(game, caster, center, 106, 'MAGICAL')) {
        if (target.hp <= 0) continue;
        const hp = target.hp;
        if (hit(game, caster, target, stats.damage, 'MAGICAL') >= hp) kills++;
      }
      game.heal(caster, Math.min(kills, 3) * stats.heal);
    }),
  card('thorn-circuit', 'Thorn Circuit', '✳', 'PHYSICAL', 9.3, 'For four seconds, the first three hits absorbed by Ward launch a Bleeding counterattack.',
    { damage: { label: 'Damage per counter', values: [15, 21, 27] },
      bleed: { label: 'Bleed damage per tick', values: 4 } },
    ({ game, caster, stats }) => {
      let charges = 3;
      arm(game, caster, 'thorn-circuit', 4, {
        wardAbsorb: ({ target, absorbed }, stop) => {
          if (target !== caster || !(absorbed > 0)) return;
          if (--charges === 0) stop();
          game.burst(caster, caster, {
            radius: 99, damage: stats.damage, type: 'PHYSICAL',
            secondary: true, kind: 'thorn-circuit', status: status('bleed', 3, stats.bleed)
          });
        }
      });
    }),
  card('shelter-kiln', 'Shelter Kiln', '▤', 'MAGICAL', 9.9, 'Gain Ward, then burst for extra damage based on the Ward left after 2.5 seconds.',
    { ward: { label: 'Ward and maximum damage bonus', values: [20, 27, 34] },
      damage: { label: 'Base damage', values: [14, 19, 24] } },
    ({ game, caster, stats }) => {
      const capacity = stats.ward;
      ward(game, caster, 2.5, capacity);
      game.schedule(2.5, () => {
        const remaining = caster.statuses.get('shield')?.power ?? 0;
        game.burst(caster, caster, {
          radius: 108, type: 'MAGICAL', damage: stats.damage + Math.min(capacity, remaining),
          kind: 'shelter-kiln', color: '#efa67f'
        });
      });
    }),
  card('glassbound-seam', 'Glassbound Seam', '◈', 'PURE', 8.8, 'Mark a delayed blast that deals extra damage to Rooted enemies.',
    { bonus: { label: 'Bonus against Rooted enemies', values: [12, 16, 20] },
      damage: { label: 'Damage', values: [38, 50, 62] } },
    ({ game, caster, aim, stats }) => {
      const center = game.limitTarget(caster, aim, 340);
      const radius = 96;
      delayedImpact(game, caster, { ...center, shape: 'circle', radius }, 0.65, 'PURE', 'glassbound-seam', () => {
        for (const target of burstTargets(game, caster, center, radius, 'PURE')) {
          const bonus = target.statuses.has('root') ? stats.bonus : 0;
          hit(game, caster, target, stats.damage + bonus, 'PURE');
        }
      });
    })
];
