// Balance numbers for the enemy overhaul (docs/design/world/17-enemy-overhaul.md, section 1).
// Run `node test-support/enemy-balance.js` for the printed table; tests/balance.test.mjs checks the bands.
// Everything is measured on real spawned enemies (Game.createEnemy), so floor and danger scaling count.
import { Game } from '../src/engine/game.js';
import { mitigate } from '../src/engine/damage.js';
import { WORLD } from '../src/world/world.js';
import { LANDS } from '../src/encounters/lands/index.js';
import { HIT_TARGET } from '../src/encounters/difficulty.js';

// Share of swings that land while the hero also moves and dodges, by weapon kind, and seconds lost per enemy
// to walking and turning. These two numbers are the only fudge in the table; they are the same for every land.
export const UPTIME = Object.freeze({ melee: .6, ranged: .65 });
export const REPOSITION = 1.2;
export const TTK_BAND = Object.freeze({ low: [15, 25], high: [25, 35] });

export function spawnFor(game, land, id) {
  const definition = game.catalog.enemies.get(id);
  game.room = { screen: { id: 'balance', danger: land.danger, region: land.region } };
  return game.createEnemy(definition, { x: 0, y: 0 }, false);
}

// Fraction of the hero's health one basic hit takes, and how many hits kill.
export function hit(enemy, hero) {
  const taken = mitigate(enemy.damage, enemy.definition.type, { armor: hero.armor, resist: hero.resist });
  return { pct: taken / hero.hp, hits: Math.ceil(hero.hp / taken) };
}

export function killSeconds(enemy, hero) {
  const weapon = hero.weapon;
  const per = mitigate(weapon.damage, weapon.type, { armor: enemy.armor, resist: enemy.resist });
  const dps = per / weapon.cooldown * UPTIME[weapon.kind === 'ranged' ? 'ranged' : 'melee'];
  return enemy.maxHp / dps + REPOSITION;
}

export function groupSeconds(enemies, hero) {
  return enemies.reduce((sum, enemy) => sum + killSeconds(enemy, hero), 0);
}

export function authoredGroups(land) {
  return Object.values(WORLD).filter(node => node.region === land.region && Array.isArray(node.encounter))
    .flatMap(node => node.encounter.map(ids => ({ room: node.id, ids })));
}

export function balanceReport() {
  const game = new Game();
  game.start('rogue', 1);
  const heroes = game.catalog.classes.list;
  const lands = LANDS.map(land => {
    const enemies = land.ids.map(id => {
      const enemy = spawnFor(game, land, id);
      const perClass = heroes.map(hero => ({ hero: hero.id, ...hit(enemy, hero) }));
      return { id, role: enemy.definition.role, hp: enemy.maxHp, damage: enemy.damage, heavy: Boolean(enemy.definition.heavy),
        pct: perClass.reduce((s, c) => s + c.pct, 0) / perClass.length,
        pctMin: Math.min(...perClass.map(c => c.pct)), pctMax: Math.max(...perClass.map(c => c.pct)),
        hits: Math.min(...perClass.map(c => c.hits)) };
    });
    const groups = authoredGroups(land).map(({ room, ids }) => {
      const spawned = ids.map(id => spawnFor(game, land, id));
      const seconds = heroes.map(hero => groupSeconds(spawned, hero));
      return { room, ids, mean: seconds.reduce((s, v) => s + v, 0) / seconds.length, min: Math.min(...seconds), max: Math.max(...seconds) };
    });
    return { land: land.id, danger: land.danger, target: HIT_TARGET[land.id], enemies, groups };
  });
  return lands;
}

export function printReport(lands = balanceReport()) {
  for (const land of lands) {
    console.log(`\n${land.land} (danger ${land.danger}, basic hit target ${(land.target * 100).toFixed(0)}%)`);
    for (const e of land.enemies) {
      console.log(`  ${e.id.padEnd(16)} ${e.role.padEnd(10)} hp ${String(e.hp).padStart(4)}  hit ${(e.pct * 100).toFixed(1).padStart(5)}%` +
        ` (${(e.pctMin * 100).toFixed(0)}-${(e.pctMax * 100).toFixed(0)})  hits to die ${e.hits}${e.heavy ? '  heavy' : ''}`);
    }
    const means = land.groups.map(g => g.mean);
    if (means.length) console.log(`  groups: ${means.length}, kill time mean ${(means.reduce((s, v) => s + v, 0) / means.length).toFixed(1)}s,` +
      ` min ${Math.min(...means).toFixed(1)}s, max ${Math.max(...means).toFixed(1)}s`);
  }
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) printReport();
