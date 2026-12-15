import { classes } from '../heroes/classes.js';
import { CLASS_DASH, movements } from '../heroes/movement.js';
import { abilities } from '../heroes/abilities.js';
import { statuses } from '../heroes/statuses.js';
import { enemies } from '../encounters/enemies.js';
import { bosses } from '../encounters/bosses.js';
import { behaviors } from '../encounters/behaviors.js';
import { landBehaviors } from '../encounters/lands/index.js';
import { enemyStatuses } from '../encounters/status.js';
import { items, dropTables, relics } from '../encounters/loot.js';
import { biomes } from '../world/biomes.js';
import { registry } from './registry.js';
import { DAMAGE } from './damage.js';
import { infusions, registerContent, weapons } from '../heroes/weapons.js';

function checkType(type) {
  if (!Object.hasOwn(DAMAGE, type)) throw new Error('Invalid damage type: ' + type);
}

// `extra` adds content on top of the game's own, with the same keys as the lists below.
export function createCatalog(extra = {}) {
  const all = (base, key) => [...base, ...(extra[key] ?? [])];
  registerContent(extra);
  const spellbook = registry('ability', all(abilities, 'abilities'), ability => {
    if (ability.type !== null) checkType(ability.type);
    if (!(ability.cooldown > 0) || !(ability.maxLevel >= 1) || typeof ability.cast !== 'function') {
      throw new Error('Invalid ability: ' + ability.id);
    }
  });
  const ai = registry('behavior', all([...behaviors, ...landBehaviors], 'behaviors'));
  const pickups = registry('item', all(items, 'items'));
  const runRelics = registry('relic', all(relics, 'relics'));
  const loot = registry('drop table', all(dropTables, 'dropTables'), table => {
    if (table.item) pickups.get(table.item);
    if (table.relic) runRelics.get(table.relic);
  });
  const checkEnemy = enemy => {
    ai.get(enemy.behavior);
    loot.get(enemy.loot);
    checkType(enemy.type);
  };
  const moves = registry('movement', all(movements, 'movement'), movement => {
    if (movement.id === CLASS_DASH || !['distance', 'duration', 'cooldown'].every(key => movement[key] > 0)) {
      throw new Error('Invalid movement: ' + movement.id);
    }
  });
  return Object.freeze({
    movement: new Map(moves.list.map(movement => [movement.id, movement])),
    weapons: registry('weapon', all(weapons, 'weapons'), weapon => checkType(weapon.type)),
    infusions: registry('infusion', all(infusions, 'infusions')),
    classes: registry('class', all(classes, 'classes'), hero => {
      hero.starting.forEach(id => spellbook.get(id));
      checkType(hero.weapon.type);
    }),
    abilities: spellbook,
    statuses: registry('status', all([...statuses, ...enemyStatuses], 'statuses'), status => {
      if (status.onTick && !(status.interval > 0)) throw new Error('Invalid status interval: ' + status.id);
    }),
    enemies: registry('enemy', all(enemies, 'enemies'), checkEnemy),
    bosses: registry('boss', all(bosses, 'bosses'), checkEnemy),
    behaviors: ai,
    items: pickups,
    relics: runRelics,
    dropTables: loot,
    biomes: registry('biome', biomes)
  });
}
