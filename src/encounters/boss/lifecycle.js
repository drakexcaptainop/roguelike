import { direction, distance } from '../../engine/math.js';
import { steer } from '../awareness.js';
import { availablePoint } from '../navigation.js';
import { shapeArena, tickArena, clearArena, claimed } from './arena.js';
import { circle, open } from './attacks.js';
import { READING, claimHabit, newReading, watchPlayer } from './reading.js';

// A boss walks at most this long towards a close-range move before it does something else.
const APPROACH_LIMIT = 1.8;

export const folioAnchor = {
  id: 'folio-anchor', name: 'Folio Anchor', behavior: 'boss-add', hp: 45, radius: 14,
  armor: 0, resist: 0, damage: 0, speed: 0, type: 'MAGICAL', shape: 'golem',
  color: '#d6bcff', loot: 'standard', noLoot: true, encounterScaled: true,
  hooks: { onDamaged({ owner }) { if (owner.hp <= 0) removeWard(owner); } }
};

function stateOf(enemy) {
  return enemy.bossState ??= { phase: 0, next: 0, recovery: 0.65, action: null, adds: [], move: null, approach: 0,
    pause: 0, story: false, reading: newReading() };
}

function removeWard(add) {
  for (const remove of add.removeWard ?? []) remove();
}

function clearEffects(game, owner) {
  game.telegraphs = game.telegraphs.filter(tell => tell.source !== owner);
  game.zones = game.zones.filter(zone => zone.source !== owner);
  game.projectiles = game.projectiles.filter(shot => shot.source !== owner);
}

function clearAdds(game, state, retain = () => false) {
  state.adds = state.adds.filter(add => {
    if (retain(add)) return true;
    removeWard(add);
    clearEffects(game, add);
    add.hp = 0;
    return false;
  });
}

function spawnAdds(game, enemy, state, { id, cap, positions }) {
  const isAnchor = id === folioAnchor.id;
  const definition = isAnchor ? folioAnchor : game.catalog.enemies.get(id);
  let live = state.adds.filter(add => add.hp > 0 && add.definition.id === id).length;
  for (const [dx, dy] of positions) {
    if (live >= cap) break;
    // An add that stays put must not sit where a shelf or wall is warned, or it would hold it down.
    const point = [[dx, dy], [dx, dy - 95], [dx, dy + 95], [-dx, -dy - 95]]
      .map(([x, y]) => availablePoint(game, { x: enemy.x + x, y: enemy.y + y }, definition.radius,
        { minimumPlayerDistance: 70 }))
      .find(found => found && !claimed(game, found, definition.radius));
    if (!point) continue;
    const options = { ...point, owner: enemy, noLoot: true };
    const add = game.spawnEnemy(id, options);
    if (!add) continue;
    state.adds.push(add);
    live++;
    if (isAnchor) {
      add.hp = add.maxHp = folioAnchor.hp;
      add.removeWard = ['armor', 'resist'].map(key => game.modify(enemy, key, { add: 12, source: add }));
    } else {
      add.activeBehavior = definition.behavior;
      add.definition = { ...add.definition, behavior: 'boss-add' };
    }
    add.activating = true;
    const tell = game.telegraph(add, { ...circle(point, definition.radius + 8), color: definition.color, delay: 0.85,
      onResolve() { add.activating = false; } });
    if (!tell) game.schedule(0.85, () => { add.activating = false; });
  }
}

function enterPhase(game, enemy, phases, next, options) {
  const state = stateOf(enemy);
  const phase = phases[next];
  clearEffects(game, enemy);
  Object.assign(state, { phase: next, next: 0, recovery: 0.8, action: null, move: null, approach: 0, pause: 0 });
  state.reading.pending = null;
  enemy.windup = 0;
  enemy.lift = 0;
  enemy.openUntil = 0;
  if (phase.clearAnchors) clearAdds(game, state, add => add.definition.id !== folioAnchor.id);
  if (options.arena) shapeArena(game, enemy, options.arena(next));
  if (phase.adds) spawnAdds(game, enemy, state, phase.adds);
  game.effect('burst', { x: enemy.x, y: enemy.y, radius: enemy.radius * 2.4, color: enemy.definition.color });
  game.emit('bossPhase', { boss: enemy, phase: next });
  options.onPhase?.({ game, enemy, state, phase: next, last: next === phases.length - 1 });
}

function synchronizePhase(game, enemy, phases, options) {
  const state = stateOf(enemy);
  if (enemy.hp <= 0) {
    clearEffects(game, enemy);
    clearAdds(game, state);
    clearArena(game, enemy);
    state.action = state.move = null;
    enemy.windup = 0;
    enemy.openUntil = 0;
    return;
  }
  const fraction = enemy.hp / game.stat(enemy, 'maxHp', enemy.maxHp);
  let next = state.phase;
  while (phases[next + 1] && fraction <= phases[next + 1].below) next++;
  if (next !== state.phase) enterPhase(game, enemy, phases, next, options);
}

export const bossAddBehavior = {
  id: 'boss-add',
  update(ctx) {
    const { game, enemy } = ctx;
    if (!enemy.activeBehavior || enemy.activating) return;
    game.catalog.behaviors.get(enemy.activeBehavior).update(ctx);
  }
};

// `phases` is a list of { below, recovery, rotation: [moves], adds }. A move is a function of
// { game, enemy, player, state, action, aim, finish } with optional `title`, `approach` (range to walk
// to first), `fallback` ({ range, move } when too far) and `opening` (seconds stuck afterwards).
// `options`: `reading` (answers to habits, see reading.js), `tune` (reading numbers), `arena(phase)`
// (all arena pieces of that phase, see arena.js), `onPhase` and `tick` for a boss's own story.
export function bossEncounter(id, phases, options = {}) {
  const onEnter = ({ game, enemy, owner, target }) =>
    synchronizePhase(game, enemy ?? owner ?? target, phases, options);
  const tune = options.tune ?? READING;

  function start({ game, enemy, player, state }, move) {
    enemy.aim = direction(enemy, player);
    const action = { room: game.room };
    Object.assign(state, { action, move: move.title ?? null, approach: 0 });
    const { recovery } = phases[state.phase];
    move({ game, enemy, player, state, action, aim: enemy.aim, finish() {
      if (state.action !== action) return;
      state.action = state.move = null;
      state.recovery = recovery;
      enemy.windup = 0;
      if (move.opening) open(game, enemy, move.opening);
    } });
  }

  return {
    phases: phases.slice(1).map(({ below }) => ({ below, onEnter })),
    hooks: { onDamaged(event) { if (event.owner.hp <= 0) onEnter(event); } },
    behavior: {
      id,
      // Used by the test room to jump straight to a phase.
      setPhase(game, enemy, next) {
        stateOf(enemy);
        enterPhase(game, enemy, phases, next, options);
      },
      update({ game, enemy, player, dt }) {
        synchronizePhase(game, enemy, phases, options);
        const state = stateOf(enemy);
        const ctx = { game, enemy, player, state, dt };
        tickArena(game, enemy);
        if (options.reading) watchPlayer(game, enemy, state.reading, player, tune);
        options.tick?.(ctx);
        if (game.time < (enemy.openUntil ?? 0)) return;
        if (state.action) {
          enemy.windup = Math.max(0, enemy.windup - dt);
          state.action.update?.(dt);
          return;
        }
        state.move = null;
        if (game.time < state.pause || player.submerged) {
          state.recovery = Math.max(0, state.recovery - dt);
          return;
        }
        const answer = options.reading && claimHabit(game, enemy, state.reading, player, options.reading, tune);
        if (answer) {
          start(ctx, answer.move);
          return;
        }
        if (state.recovery > 1e-8) {
          state.recovery -= dt;
          return;
        }
        const { rotation } = phases[state.phase];
        let move = rotation[state.next];
        enemy.aim = direction(enemy, player);
        const range = distance(enemy, player);
        if (move.fallback && range > move.fallback.range) move = move.fallback.move;
        if (range > (move.approach ?? Infinity)) {
          state.approach += dt;
          steer(game, enemy, player, dt);
          if (state.approach >= APPROACH_LIMIT) {
            state.approach = 0;
            state.next = (state.next + 1) % rotation.length;
          }
          return;
        }
        state.next = (state.next + 1) % rotation.length;
        start(ctx, move);
      }
    }
  };
}
