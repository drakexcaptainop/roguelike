import { ring } from './combat.js';

// A blast that warns first and still goes off if its owner is already dead.
export function burstTell(game, enemy, { radius, delay, color }) {
  const point = { x: enemy.x, y: enemy.y };
  game.telegraph(enemy, { ...ring(point, radius), delay, color, persistOnDeath: true,
    onResolve() {
      game.burst(enemy, point, { radius, damage: enemy.damage * 1.3, type: 'PHYSICAL' });
    } });
}
