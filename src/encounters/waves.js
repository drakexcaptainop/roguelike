import { BIOME_IDS } from '../world/biomes.js';
import { eliteAffixes } from './behaviors.js';

const finales = ['mother-gumroot', 'root-surveyor', 'drowned-vane', 'bell-tower-matriarch', 'unbound-catalog', 'last-kiln'];
export const LAND_ENCOUNTERS = [
  [
    [['gumroot', 'bramble-stalker'], ['gumroot', 'gumroot']],
    [['rust-tinker', 'gumroot'], ['rust-tinker', 'bramble-stalker']]
  ], [
    [['shellback', 'bramble-stalker']],
    [['bog-witch', 'candle-acolyte']]
  ], [
    [['marsh-diver', 'gumroot'], ['marsh-diver', 'rust-tinker']],
    [['marsh-diver', 'rust-tinker', 'bog-witch'], ['marsh-diver', 'gumroot', 'bog-witch']]
  ], [
    [['storm-harpy', 'rust-tinker'], ['storm-harpy', 'shellback']],
    [['lantern-duelist', 'storm-harpy'], ['lantern-duelist', 'shellback']]
  ], [
    [['grave-hound', 'lantern-duelist', 'candle-acolyte'], ['grave-hound', 'candle-acolyte', 'bog-witch']],
    [['grave-hound', 'grave-hound', 'bog-witch'], ['grave-hound', 'lantern-duelist', 'bog-witch', 'candle-acolyte']]
  ], [
    [['lantern-duelist', 'candle-acolyte', 'shellback'], ['storm-harpy', 'lantern-duelist', 'candle-acolyte']],
    [['grave-hound', 'storm-harpy', 'shellback'], ['grave-hound', 'lantern-duelist', 'shellback', 'candle-acolyte']]
  ]
];

export function floorEncounter(floor) {
  const index = Math.min(BIOME_IDS.length, Math.max(1, floor)) - 1;
  return { biomeId: BIOME_IDS[index], bossId: finales[index], rooms: 3, combatRooms: 2,
    maxEnemies: [2, 3, 3, 3, 4, 4][index], hpScale: 1 + index * .085, damageScale: 1 + index * .045,
    eliteChance: [0, 0, .18, .22, .27, .3][index] };
}

export function scaleEnemy(definition, floor, affix) {
  if (definition.encounterScaled) return definition;
  const { hpScale, damageScale } = floorEncounter(floor);
  return { ...definition, encounterScaled: true, hp: Math.round(definition.hp * hpScale * (affix ? 1.24 : 1)),
    damage: definition.damage * damageScale * (affix ? 1.12 : 1),
    ...(affix && { affixes: [affix], loot: 'elite' }) };
}

export function encounter({ catalog, floor, index, rooms = 3, random }) {
  const settings = floorEncounter(floor);
  if (index === rooms - 1) return [catalog.bosses.list.find(boss => boss.id === settings.bossId) ?? catalog.bosses.list[0]].filter(Boolean);
  const rows = LAND_ENCOUNTERS[Math.min(LAND_ENCOUNTERS.length, floor) - 1][Math.min(index, 1)];
  const options = rows.length > 1 && rows.at(-1).length === 4 && random() >= .15 ? rows.slice(0, -1) : rows;
  const ids = options[Math.floor(random() * options.length)];
  const available = catalog.enemies.list.filter(enemy => !enemy.noLoot);
  const eliteIndex = random() < settings.eliteChance ? Math.floor(random() * ids.length) : -1;
  return ids.map((id, index) => {
    const definition = catalog.enemies.has(id) ? catalog.enemies.get(id) : available[index % available.length];
    const affix = index === eliteIndex ? eliteAffixes[Math.floor(random() * eliteAffixes.length)] : undefined;
    return definition && scaleEnemy(definition, floor, affix);
  }).filter(Boolean);
}
