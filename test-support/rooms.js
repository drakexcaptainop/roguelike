import { Game } from '../src/engine/game.js';
import { layouts } from '../src/world/layouts.js';
import { WORLD } from '../src/world/world.js';

export function retainedBossRoom(biome, boss) {
  return {
    id: 'fixture-boss', name: 'Boss test chamber', region: biome, danger: 2, type: 'boss', layer: 'surface',
    layout: layouts[biome].at(-1), exits: {}, encounter: boss, x: 7, y: 0
  };
}

export function bossGame(biome, boss) {
  const room = retainedBossRoom(biome, boss);
  return new Game({ world: { ...WORLD, [room.id]: room } });
}
