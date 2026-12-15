import { starterWeapon } from "./weapons.js";
import { clamp } from '../engine/math.js';

const offeringHits = new WeakMap();
const ashReadyAt = new WeakMap();
const heartwoodReadyAt = new WeakMap();

function sweptContact(from, to, target, radius) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lengthSquared = dx * dx + dy * dy;
  const projection = lengthSquared > 0
    ? clamp(((target.x - from.x) * dx + (target.y - from.y) * dy) / lengthSquared, 0, 1)
    : 0;
  return Math.hypot(target.x - from.x - projection * dx, target.y - from.y - projection * dy) <= radius;
}

function applyVeilEmber(game, owner) {
  const center = { x: owner.x, y: owner.y };
  const radius = 54;
  const scorched = new Set();
  const scorch = target => {
    if (target.hp <= 0 || scorched.has(target)) return;
    scorched.add(target);
    game.applyStatus(target, 'burn', 1.5, { source: owner, power: 4 });
  };
  const zone = game.zone(owner, center, {
    radius, duration: 1.5, color: '#e084b0', kind: 'veil-drift',
    onTick({ targets }) {
      for (const target of targets) scorch(target);
    }
  });
  if (!zone) return;
  for (const target of game.targets(owner)) {
    if (Math.hypot(target.x - center.x, target.y - center.y) <= radius + target.radius &&
      (game.lineOfSight?.(center, target) ?? true)) scorch(target);
  }
}

export const classes = [
  {
    id: 'rogue', name: 'Rogue', icon: '◆', color: '#79e2bd', description: 'Cut through the pack and slip away.',
    hp: 91, speed: 257, armor: 12, resist: 6, starting: ['crescent-cut', 'needle-rush'],
    weapon: starterWeapon("twin-knives"),
    dash: { id: 'slipstep', name: 'Slipstep', description: 'Dash through enemies and Mark them.', distance: 144, duration: 0.15, cooldown: 2.3,
      onMove({ game, owner, dash, from, to }) {
        const marked = dash.marked ??= new Set();
        for (const target of game.targets(owner)) {
          if (target.hp <= 0 || marked.has(target) || !sweptContact(from, to, target, owner.radius + target.radius)) continue;
          marked.add(target);
          game.applyStatus(target, 'mark', 3, { source: owner });
        }
      }
    },
    passive: { name: 'Open Seam', description: 'Weapon hits consume Mark to add 9 physical damage per target.' },
    hooks: {
      onBeforeHit({ game, target, hit }) {
        const mark = target.statuses.get('mark');
        if (!hit.weapon || !mark) return;
        game.expireStatus(target, 'mark', mark);
        hit.damage += 9;
      }
    }
  },
  {
    id: 'priest', name: 'Priest', icon: '✦', color: '#ffe0a0', description: 'Pierce armored foes and restore your strength.',
    hp: 107, speed: 193, armor: 6, resist: 23, starting: ['sun-lance', 'vigil'],
    weapon: starterWeapon("dawn-scepter"),
    dash: { id: 'mercy-step', name: 'Mercy Step', description: 'Dash and gain Ward on landing.', distance: 100, duration: 0.2, cooldown: 3.1,
      onEnd({ game, owner }) {
        game.applyStatus(owner, 'shield', 2, { source: owner, power: 8 });
        game.effect('vigil', { x: owner.x, y: owner.y, radius: 36, color: '#ffe69a' });
      }
    },
    passive: { name: 'Quiet Offering', description: 'Every fourth weapon hit that deals damage heals 4 HP.' },
    hooks: {
      onHit({ game, owner, weapon, amount }) {
        if (!weapon || amount <= 0) return;
        const count = (offeringHits.get(owner) ?? 0) + 1;
        offeringHits.set(owner, count % 4);
        if (count === 4) game.heal(owner, 4);
      }
    }
  },
  {
    id: 'warlock', name: 'Warlock', icon: '◈', color: '#d1a3ff', description: 'Burn enemies and drain their life.',
    hp: 92, speed: 216, armor: 7, resist: 17, starting: ['cinder-bloom', 'blood-pact'],
    weapon: starterWeapon("hush-ember"),
    dash: { id: 'veil-drift', name: 'Veil Drift', description: 'Dash and leave behind a burning ember.', distance: 124, duration: 0.23, cooldown: 2.65,
      onStart({ game, owner }) { applyVeilEmber(game, owner); }
    },
    passive: { name: 'Ash Dividend', description: 'Killing a Burning enemy heals 4 HP, up to once per second.' },
    hooks: {
      onKill({ game, owner, target }) {
        if (!target.statuses.has('burn') || game.time < (ashReadyAt.get(owner) ?? 0)) return;
        ashReadyAt.set(owner, game.time + 1);
        game.heal(owner, 4);
      }
    }
  },
  {
    id: 'druid', name: 'Druid', icon: '❖', color: '#d8e879', description: 'Hold your ground with roots and heavy swings.',
    hp: 128, speed: 177, armor: 25, resist: 10, starting: ['root-ring', 'briar-hide'],
    weapon: starterWeapon("maul"),
    dash: { id: 'bramble-bound', name: 'Bramble Bound', description: 'Dash and damage nearby enemies on landing, Slowing survivors.', distance: 117, duration: 0.18, cooldown: 3.3,
      onEnd({ game, owner }) {
        game.burst(owner, owner, { radius: 72, damage: 12, type: 'PHYSICAL', color: '#b9ed86',
          kind: 'bramble-bound', status: { id: 'slow', duration: 1.2 } });
      }
    },
    passive: { name: 'Heartwood', description: 'Hitting a Slowed or Rooted enemy with a weapon grants 6 Ward every 1.5s.' },
    hooks: {
      onHit({ game, owner, target, weapon, amount }) {
        if (!weapon || amount <= 0 || game.time < (heartwoodReadyAt.get(owner) ?? 0)) return;
        if (!target.statuses.has('slow') && !target.statuses.has('root')) return;
        heartwoodReadyAt.set(owner, game.time + 1.5);
        game.applyStatus(owner, 'shield', 2, { source: owner, power: 6 });
      }
    }
  }
];
