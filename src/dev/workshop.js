// YOUR CONTENT GOES HERE. Add an entry to a list, refresh /dev.html, and it is in the menus.
// Nothing in this file reaches the real game. See README.md for how to move an entry into the game.
import { classes as gameClasses } from '../heroes/classes.js';
import { rankedAbility } from '../heroes/ability-ranks.js';
import { canStart, cone, windup } from '../encounters/combat.js';
import { steer } from '../encounters/awareness.js';
import { bossEncounter } from '../encounters/boss/lifecycle.js';
import { circle, combo, hit, lane, move, volley } from '../encounters/boss/attacks.js';
import { direction, distance } from '../engine/math.js';

// Optional fields everywhere:
//   look: id of existing art to borrow (3D model for enemies/bosses/classes, icon for weapons/abilities).

// ---- Weapons --------------------------------------------------------------
// shape: slice, cleave, thrust, crush, orbit, beam (melee) · arrow, wisp, crescent, ray, ember (ranged)
// type: PHYSICAL, MAGICAL, PURE
const testGlaive = {
  id: 'test-glaive', name: 'Test Glaive', kind: 'melee', shape: 'cleave', type: 'PHYSICAL',
  damage: 30, range: 130, spread: 1.1, cooldown: .5, stride: .7, color: '#7fffd4', look: 'spear',
  description: 'Example weapon. Each hit restores 1 HP.',
  onWeaponHit({ game, source }) { game.heal(source, 1); }
};
export const weapons = [testGlaive];

// ---- Infusions ------------------------------------------------------------
export const infusions = [
  { id: 'test-gravity', name: 'Gravity (test)', icon: '◎', color: '#c58bff', look: 'moonlight',
    description: 'Example infusion. Hits drag the target toward you.',
    onWeaponHit({ game, source, target }) { if (target.hp > 0) game.pull(target, source, 30); } }
];

// ---- Abilities ------------------------------------------------------------
// Quasar: hold still while it charges, then a wall of energy rolls out the way you aimed.
const QUASAR = { delay: 1.2, length: 760, width: 150, travel: .3, steps: 10, color: '#9ad8ff' };

function quasar({ game, caster, angle, stats }) {
  const { delay, length, width, travel, steps, color } = QUASAR;
  const origin = { x: caster.x, y: caster.y };
  const ux = Math.cos(angle), uy = Math.sin(angle);
  const beam = { shape: 'line', ...origin, angle, length, width, color };
  game.applyStatus(caster, 'root', delay, { source: caster });
  // Sparks gather on the caster while the floor shows where the wave will go.
  for (let time = 0; time < delay; time += .2) {
    game.schedule(time, () => game.effect('burst', { ...origin, radius: 20 + time * 34, color }));
  }
  game.telegraph(caster, { ...beam, delay, onResolve() {
    game.telegraph(caster, { ...beam, color: '#eafaff', delay: travel + .15 });
    const struck = new Set();
    for (let step = 1; step <= steps; step++) game.schedule(travel * (step - 1) / steps, () => {
      const front = length * step / steps;
      game.effect('burst', { x: origin.x + ux * front, y: origin.y + uy * front, radius: width / 2, color });
      for (const target of game.targets(caster)) {
        const dx = target.x - origin.x, dy = target.y - origin.y;
        const along = dx * ux + dy * uy;
        if (struck.has(target) || target.hp <= 0 || along < -target.radius || along > front + target.radius ||
          Math.abs(dy * ux - dx * uy) > width / 2 + target.radius) continue;
        struck.add(target);
        game.damage(caster, target, stats.damage, 'MAGICAL');
      }
    });
  } });
}

// rankedAbility(rarity, id, name, icon, damageType | null, cooldown, description, ranks, cast)
export const abilities = [
  rankedAbility('epic', 'test-nova', 'Test Nova', '✺', 'MAGICAL', 4, 'Example ability. A ring that slows.',
    { damage: { label: 'Damage', values: [30, 45, 60] } },
    ({ game, caster, stats }) => game.burst(caster, caster, { radius: 150, damage: stats.damage,
      type: 'MAGICAL', color: '#8fe0ff', kind: 'test-nova', status: { id: 'slow', duration: 2 } })),
  { ...rankedAbility('epic', 'frenzy', 'Frenzy', 'ϟ', null, 14, 'Attack far faster for five seconds.',
    { haste: { label: 'Attack speed', values: [1.8, 2.1, 2.4], unit: '%' } },
    ({ game, caster, stats }) => {
      game.modify(caster, 'attackSpeed', { mult: stats.haste, duration: 5, source: 'frenzy' });
      game.effect('burst', { x: caster.x, y: caster.y, radius: 46, color: '#ffcf5c' });
    }), look: 'storm' },
  { ...rankedAbility('legendary', 'quasar', 'Quasar', '✹', 'MAGICAL', 16,
    'Charge for a moment, rooted, then release a huge wave that passes through everything.',
    { damage: { label: 'Damage', values: [90, 130, 170] } }, quasar), look: 'moonlight' }
];

// ---- Playable classes -----------------------------------------------------
// Easiest way: copy an existing class and change what you need.
const rogue = gameClasses.find(hero => hero.id === 'rogue');
export const classes = [
  { ...rogue, id: 'test-monk', name: 'Test Monk', look: 'rogue', color: '#ffb86b',
    description: 'Example class built from the Rogue.', hp: 110, speed: 240,
    starting: ['test-nova', 'crescent-cut'], weapon: testGlaive,
    passive: { name: 'Second Wind', description: 'Kills restore 8 HP.' },
    hooks: { onKill({ game, owner }) { game.heal(owner, 8); } } }
];

// ---- Movement abilities ----------------------------------------------------
// id, name, description, distance, duration, cooldown, color. See src/heroes/movement.js for the
// optional `crosses(feature)` rule and onStart/onMove/onEnd.
export const movement = [];

// ---- AI behaviors ---------------------------------------------------------
// update() runs every simulation step. An enemy picks one with `behavior`.
export const behaviors = [
  { id: 'test-brute', update({ game, enemy, player, dt }) {
    const range = 105;
    enemy.aim = enemy.windup > 0 ? enemy.aim : direction(enemy, player);
    if (canStart(game, enemy) && distance(enemy, player) < range && game.lineOfSight(enemy, player)) {
      const angle = enemy.aim;
      windup(game, enemy, cone(enemy, angle, range, .9), enemy.definition.windup, () =>
        game.arc(enemy, angle, { range, spread: .9, damage: enemy.damage, type: enemy.definition.type }));
    } else if (!enemy.windup) steer(game, enemy, player, dt);
  } }
];

// ---- Enemies --------------------------------------------------------------
export const enemies = [
  { id: 'test-brute', name: 'Test Brute', behavior: 'test-brute', look: 'grave-hound', color: '#ff8fa3',
    hp: 160, speed: 120, radius: 19, armor: 10, resist: 5, damage: 16, type: 'PHYSICAL',
    range: 105, windup: .6, cooldown: 1.8, poise: 40, loot: 'standard' }
];

// ---- Bosses ---------------------------------------------------------------
// A move receives { game, enemy, player, aim }. hit() warns, waits `delay`, then damages.
// move(name, run, extra) names it; `opening` leaves the boss stuck afterwards, `approach` walks in first.
const slam = move('Slam', ctx => hit(ctx, [circle(ctx.enemy, 130)], .85, 22, 'PHYSICAL'), { opening: 1.2 });
const beam = move('Beam', ctx => hit(ctx, [lane(ctx.enemy, ctx.aim, 340, 54)], .75, 20, 'MAGICAL'));
const spray = move('Spray', ctx => volley(ctx, [-.3, -.15, 0, .15, .3].map(turn => ctx.aim + turn),
  { delay: .6, speed: 360, range: 430, damage: 14 }));
const stars = move('Stars', ctx => hit(ctx, [-100, 0, 100].map(dx => circle({ x: ctx.player.x + dx, y: ctx.player.y }, 45)),
  .8, 18, 'PURE'));
// combo() plays beats in order: a quick one, then a late one.
const oneTwo = move('One, two', combo(
  ctx => hit(ctx, [lane(ctx.enemy, ctx.aim, 300, 44)], .5, 12, 'PHYSICAL'),
  ctx => hit(ctx, [circle(ctx.enemy, 135)], 1.05, 20, 'MAGICAL')
), { opening: 1.4 });

const warden = bossEncounter('test-warden', [
  { below: 1, recovery: .9, rotation: [slam, beam] },
  { below: .6, recovery: .7, rotation: [spray, oneTwo, beam], adds: { id: 'test-brute', cap: 1, positions: [[130, 0]] } },
  { below: .3, recovery: .55, rotation: [stars, spray, oneTwo] }
], {
  // Answers to what the boss notices (see encounters/boss/reading.js).
  reading: {
    healing: { label: 'No you don’t', move: beam },
    spamming: { label: 'Seen it', move: stars },
    range: { label: 'Too far', move: spray }
  },
  // Every arena piece of a phase; solid ones need room around them (see encounters/boss/arena.js).
  arena: phase => phase < 1 ? [] : [{ key: 'goo', look: 'jam', kind: 'jam', x: 620, y: 330, radius: 55 }]
});
behaviors.push(warden.behavior);

export const bosses = [
  { id: 'test-warden', name: 'The Test Warden', behavior: 'test-warden', look: 'root-surveyor', color: '#ffd166',
    hp: 700, armor: 18, resist: 18, speed: 95, radius: 34, type: 'MAGICAL', damage: 0, range: 355,
    windup: .65, cooldown: 1, encounterScaled: true, loot: 'champion',
    phases: warden.phases, hooks: warden.hooks }
];

// Also accepted: items, relics, dropTables, statuses.
