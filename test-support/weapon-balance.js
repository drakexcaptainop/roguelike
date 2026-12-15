import { Game, STEP } from '../src/engine/game.js';
import { direction, distance } from '../src/engine/math.js';
import { movementPath } from '../src/encounters/navigation.js';

const screens = ['M1', 'M4', 'W2', 'R4', 'M9', 'R7'];
const seeds = [42, 513, 90210];

function fight(game, classId, screen, seed) {
  game.start(classId, seed);
  game.enterRoom(screen);
  const { player, room } = game;
  const ranged = ['priest', 'warlock'].includes(classId);
  const pure = classId === 'priest';
  let goal;
  let dealt = 0;
  let lost = 0;
  const off = game.on('damage', ({ target, amount }) => {
    if (target === player) lost += amount;
    else dealt += amount;
  });
  let frame = 0;
  for (; frame < 120 * 90 && !room.cleared && game.mode === 'playing' && game.room === room; frame++) {
    const enemies = room.enemies.filter(enemy => enemy.hp > 0 && !enemy.untargetable);
    const pressure = enemy => distance(player, enemy) + (enemy.isBoss ? 130 : 0);
    const target = enemies.sort((a, b) => pressure(a) - pressure(b))[0];
    if (!target) { game.step(STEP); continue; }
    const reach = distance(player, target);
    const visible = game.lineOfSight(player, target);
    const guarded = !pure && target.definition.id === 'shellback' && !target.ai?.staggerUntil &&
      Math.cos(direction(target, player) - target.aim) > .49;
    if (frame % 12 === 0 || !goal) {
      const angle = direction(target, player);
      const directions = guarded ? [target.aim + 2.05, target.aim - 2.05, target.aim + Math.PI] :
        [angle, angle + .66, angle - .66, angle + 1.3, angle - 1.3, angle + Math.PI];
      goal = player;
      if (!visible || guarded || reach > (ranged ? 230 : 63) || reach < (ranged ? 100 : 35)) {
        search: for (const radius of ranged ? [185, 125, 75, 40] : [55, 41, 30]) {
          for (const aim of directions) {
            const point = { x: target.x + Math.cos(aim) * radius, y: target.y + Math.sin(aim) * radius };
            if (!game.isWalkable(point, player.radius) || !game.lineOfSight(point, target)) continue;
            const path = movementPath(game, player, point);
            if (!path) continue;
            goal = path[0] ?? point;
            break search;
          }
        }
      }
    }
    const warning = game.telegraphs.find(tell => tell.source.side === 'enemy' && !tell.cancelled &&
      distance(player, tell) < (tell.radius ?? 115) + 24 && tell.remaining < .26);
    const movement = warning ? { x: player.x - warning.x, y: player.y - warning.y } :
      distance(player, goal) > 3 ? { x: goal.x - player.x, y: goal.y - player.y } : { x: 0, y: 0 };
    game.step(STEP, { ...movement, aim: target, attack: visible && reach < (ranged ? 370 : 95),
      casts: visible && reach < (ranged ? 275 : 88) ? [0, 1] : [],
      drink: player.hp < player.maxHp * .58, dash: Boolean(warning) });
  }
  off();
  return { won: room.cleared, seconds: frame / 120, lost, dealt };
}

for (const classId of ['rogue', 'priest', 'warlock', 'druid']) {
  const game = new Game();
  const results = screens.map(screen => seeds.map(seed => fight(game, classId, screen, seed)));
  const summary = trials => {
    const wins = trials.filter(trial => trial.won);
    const mean = (rows, field) => rows.length ? +(rows.reduce((sum, row) => sum + row[field], 0) / rows.length).toFixed(1) : null;
    return { wins: wins.length, trials: trials.length, clearSeconds: mean(wins, 'seconds'),
      damageTaken: mean(trials, 'lost'), damageDealt: mean(trials, 'dealt') };
  };
  console.log(JSON.stringify({ classId, rooms: summary(results.slice(0, 4).flat()),
    gumroot: summary(results[4]), surveyor: summary(results[5]) }));
}
