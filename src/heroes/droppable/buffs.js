const activeBuffs = new WeakMap();

// Card charges belong to the cast that armed them, even if that card is replaced.
export function arm(game, caster, id, duration, events) {
  const buffs = activeBuffs.get(caster) ?? new Map();
  activeBuffs.set(caster, buffs);
  buffs.get(id)?.stop();

  const ends = game.time + duration;
  const unsubscribe = [];
  let cancelExpiry;
  const stop = () => {
    cancelExpiry?.();
    for (const unsubscribeEvent of unsubscribe) unsubscribeEvent();
    if (buffs.get(id)?.stop === stop) buffs.delete(id);
  };
  const scheduleExpiry = () => {
    cancelExpiry?.();
    cancelExpiry = game.schedule(Math.max(0, ends - game.time), stop);
  };

  for (const [name, callback] of Object.entries(events)) {
    unsubscribe.push(game.on(name, event => {
      if (game.player === caster && game.time < ends) callback(event, stop);
    }));
  }
  unsubscribe.push(game.on('room', () => {
    if (game.player !== caster || game.time >= ends) stop();
    else scheduleExpiry();
  }));
  unsubscribe.push(game.on('mode', ({ mode }) => {
    if (['select', 'dead', 'victory'].includes(mode)) stop();
  }));
  unsubscribe.push(game.on('start', () => {
    if (game.player !== caster) stop();
  }));
  buffs.set(id, { id, duration, ends, stop });
  scheduleExpiry();
}

export function armedEffects(caster) {
  return activeBuffs.get(caster)?.values() ?? [];
}
