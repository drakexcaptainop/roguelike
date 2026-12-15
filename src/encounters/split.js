// Gumroot's split-and-rejoin, shared by the ordinary Gumroots and by Mother Gumroot.
import { direction, distance } from '../engine/math.js';
import { cancelAction, mind, offset, steer } from './awareness.js';

export function split(game, enemy, champion) {
  const ai = mind(enemy);
  const directionFromPlayer = direction(game.player, enemy);
  const children = [-1, 1].map(side => game.spawnEnemy('gumroot', {
    ...offset(enemy, directionFromPlayer + side * Math.PI / 2, 68), noLoot: true
  })).filter(Boolean);
  if (children.length !== 2) {
    for (const child of children) child.hp = 0;
    return;
  }
  for (const child of children) {
    child.owner = champion ? enemy : undefined;
    child.radius = 14;
    child.hp = child.maxHp = 48 + game.room.screen.danger * 5;
    child.speed = 112;
    child.aim = direction(child, game.player);
    child.blobParent = enemy;
    mind(child).awake = true;
  }
  ai.children = children;
  ai.mergeAt = game.time + 3.5;
  if (!champion) enemy.untargetable = true;
  game.effect('word', { x: enemy.x, y: enemy.y, label: 'SPLIT', color: '#ffd09e' });
}

export function updateMerge(game, enemy, dt) {
  const ai = mind(enemy);
  if (!ai.children) return false;
  const [left, right] = ai.children;
  if (left.hp <= 0 || right.hp <= 0) {
    for (const child of ai.children) child.blobParent = null;
    ai.children = null;
    if (!enemy.isBoss) {
      enemy.untargetable = false;
      game.damage(game.player, enemy, enemy.hp + 1, 'PURE', { secondary: true });
    }
    return false;
  }
  if (game.time < ai.mergeAt) return !enemy.isBoss;
  const middle = game.groundPoint({ x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 }, enemy.radius);
  for (const child of ai.children) {
    cancelAction(child);
    steer(game, child, middle, dt, 1.36);
  }
  if (distance(left, right) < 40 || game.time >= ai.mergeAt + 5) {
    for (const child of ai.children) {
      child.hp = 0;
      game.cancelSource(child);
    }
    ai.children = null;
    enemy.untargetable = false;
    if (!enemy.isBoss) Object.assign(enemy, middle);
    game.heal(enemy, enemy.maxHp * (enemy.isBoss ? .08 : .24));
    game.effect('word', { x: enemy.x, y: enemy.y, label: 'REJOIN', color: '#ffd09e' });
  }
  return !enemy.isBoss;
}

export function goo(game, enemy) {
  game.zone(enemy, enemy, { radius: enemy.radius * 2.15, duration: 3.2, interval: .2,
    color: '#e49a59', status: { id: 'slow', duration: .5, power: .33 } });
}
