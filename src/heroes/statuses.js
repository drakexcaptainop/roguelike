const EPSILON = 1e-8;

function clearLegacyWindup(target) {
  if (['pursue', 'kite', 'warden'].includes(target.definition?.behavior) && target.windup > 0) {
    target.windup = 0;
    target.attackTimer = target.definition.cooldown;
  }
}

function updateStackTimer(game, effect, stacks) {
  const nearest = Math.min(...stacks.map(stack => Math.min(stack.nextTick, stack.ends)));
  effect.nextTick = Math.max(EPSILON, nearest - game.time);
  effect.remaining = Math.max(...stacks.map(stack => stack.ends)) - game.time;
}

function stackingDamage(id, name, type, interval) {
  const timers = new WeakMap();
  return {
    id, name, interval,
    onApply({ game, target, effect, incoming = effect }) {
      const stacks = timers.get(target) ?? [];
      stacks.push({ source: incoming.source, power: incoming.power, nextTick: game.time + interval,
        ends: game.time + (incoming.duration ?? incoming.remaining) });
      if (stacks.length > 3) stacks.shift();
      timers.set(target, stacks);
      effect.stacks = stacks;
      updateStackTimer(game, effect, stacks);
    },
    onTick({ game, target, effect }) {
      const stacks = effect.stacks;
      if (!stacks) return;
      while (target.hp > 0 && target.statuses.get(id) === effect) {
        const due = stacks.filter(stack => stack.nextTick <= Math.min(game.time, stack.ends) + EPSILON)
          .sort((a, b) => a.nextTick - b.nextTick)[0];
        if (!due) break;
        due.nextTick += interval;
        game.damage(due.source, target, due.power, type, { secondary: true, periodic: true });
      }
      if (target.statuses.get(id) !== effect) return;
      const active = stacks.filter(stack => stack.ends > game.time + EPSILON);
      if (!active.length) game.expireStatus(target, id, effect);
      else {
        timers.set(target, active);
        effect.stacks = active;
        updateStackTimer(game, effect, active);
      }
    },
    onExpire({ target }) { timers.delete(target); }
  };
}

export const statuses = [
  {
    id: 'stun', name: 'Stunned', preventsMove: true, preventsAttack: true, preventsCast: true,
    onApply({ target }) { clearLegacyWindup(target); }
  },
  { id: 'slow', name: 'Slowed', speedMultiplier: 0.53 },
  { id: 'chill', name: 'Chilled', speedMultiplier: 0.62 },
  {
    id: 'silence', name: 'Silenced', preventsCast: true,
    onApply({ target }) {
      if (target.definition?.behavior !== 'pursue') clearLegacyWindup(target);
    }
  },
  { id: 'root', name: 'Rooted', preventsMove: true },
  {
    id: 'burn', name: 'Burning', interval: 0.5,
    onTick({ game, target, source, power, effect }) {
      const hp = target.hp;
      const amount = game.damage(source, target, power, 'MAGICAL', { secondary: true, periodic: true });
      if (amount >= hp) effect.data?.rewardKill?.();
    }
  },
  stackingDamage('bleed', 'Bleeding', 'PHYSICAL', .75),
  stackingDamage('poison', 'Poisoned', 'MAGICAL', .6),
  { id: 'sunder', name: 'Sundered' },
  { id: 'dull', name: 'Dulled' },
  { id: 'mark', name: 'Marked' },
  { id: 'shield', name: 'Warded', absorbsDamage: true },
  { id: 'haste', name: 'Hastened', speedMultiplier: effect => 1 + effect.power },
  {
    id: 'lifesteal', name: 'Blood Pact',
    hooks: {
      onHit({ game, owner, effect, amount, direct, secondary, periodic }) {
        if (direct || !secondary || periodic || game.periodicDepth > 0) game.heal(owner, amount * effect.power);
      }
    }
  },
  {
    id: 'field-dressing', name: 'Field Dressing', interval: 1,
    onApply({ effect, incoming = effect }) {
      effect.power = incoming.power;
      effect.remaining = incoming.duration;
      effect.nextTick = effect.definition.interval;
    },
    onTick({ game, target, power }) { game.heal(target, power); }
  }
];
