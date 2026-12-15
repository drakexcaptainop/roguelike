const spentRoom = new WeakMap();
const scaledActions = new Set(['arc', 'burst', 'fire', 'zone', 'summon', 'telegraph']);
const damageStatuses = new Set(['bleed', 'burn']);
const multiplier = 1.18;

// Keep the bonus on effects created by this cast, including callbacks that
// close over its game argument and execute after the player takes another action.
function gameForCast(game, caster) {
  const scaleStatus = (id, options) => damageStatuses.has(id) && Number.isFinite(options?.power)
    ? { ...options, power: options.power * multiplier } : options;

  const scope = new Proxy(game, {
    get(target, key) {
      const method = Reflect.get(target, key);
      if (typeof method !== 'function') return method;
      if (key === 'damage') {
        return (source, victim, raw, ...args) =>
          method.call(target, source, victim, source === caster ? raw * multiplier : raw, ...args);
      }
      if (key === 'applyStatus') {
        return (victim, id, duration, options) =>
          method.call(target, victim, id, duration, scaleStatus(id, options));
      }
      if (scaledActions.has(key)) {
        return (source, ...args) => {
          if (source !== caster) return method.call(target, source, ...args);
          const options = { ...args.at(-1) };
          if (Number.isFinite(options.damage)) options.damage *= multiplier;
          if (options.status) options.status = scaleStatus(options.status.id, options.status);
          for (const name of ['onTick', 'onResolve', 'onHit', 'onExpire']) {
            const callback = options[name];
            if (typeof callback === 'function') {
              options[name] = (event, ...rest) =>
                callback(event?.game === target ? { ...event, game: scope } : event, ...rest);
            }
          }
          args[args.length - 1] = options;
          return method.call(target, source, ...args);
        };
      }
      return method.bind(target);
    }
  });
  return scope;
}

export function castWithRelics(event) {
  const { game, caster, ability } = event;
  if (!ability.type || !caster.relics?.has('monogram-stone') || spentRoom.get(caster) === game.room) {
    return ability.cast(event);
  }
  const room = game.room;
  spentRoom.set(caster, room);
  const result = ability.cast({ ...event, game: gameForCast(game, caster) });
  if (result === false) spentRoom.delete(caster);
  return result;
}
