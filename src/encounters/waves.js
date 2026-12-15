import { BIOME_IDS } from '../world/biomes.js';
import { eliteAffixes } from './behaviors.js';

const finales = ['mother-gumroot', 'root-surveyor', 'drowned-vane', 'bell-tower-matriarch', 'unbound-catalog', 'last-kiln'];
// The enemies each land draws from (stage 7). The test room, the balance script and the tests read this.
export const LAND_POOLS = Object.freeze({
  meadows: ['hedge-jack', 'pinwheel-pest', 'honeycap-brute', 'marble-slinger'],
  whisperwood: ['hushling', 'thorn-listener', 'veil-stalker', 'moss-choir'],
  rootways: ['burrow-grub', 'spore-puffer', 'knot-warden', 'rootweaver'],
  lagoon: ['tide-mourner', 'marsh-diver', 'bell-hand', 'barnacle-knight'],
  archive: ['page-moth', 'binder', 'index-wraith', 'ink-scribe'],
  gallowmere: ['weeper', 'hearse-bearer', 'grave-hound', 'lamplighter'],
  cellars: ['ash-crawler', 'kiln-thrall', 'cinder-sentinel', 'bone-furnace']
});

// Pools for the six retained floors, two rows each (first and second combat room). The Stormspire floor keeps
// the old roster, which is saved for that land. The last floor borrows the Cellars.
export const LAND_ENCOUNTERS = [
  [
    [['honeycap-brute', 'hedge-jack'], ['pinwheel-pest', 'marble-slinger']],
    [['marble-slinger', 'pinwheel-pest'], ['honeycap-brute', 'marble-slinger']]
  ], [
    [['veil-stalker', 'hushling', 'thorn-listener']],
    [['moss-choir', 'moss-choir', 'veil-stalker']]
  ], [
    [['tide-mourner', 'barnacle-knight'], ['marsh-diver', 'barnacle-knight']],
    [['bell-hand', 'marsh-diver', 'barnacle-knight'], ['bell-hand', 'tide-mourner', 'barnacle-knight']]
  ], [
    [['storm-harpy', 'rust-tinker'], ['storm-harpy', 'shellback']],
    [['lantern-duelist', 'storm-harpy'], ['lantern-duelist', 'shellback']]
  ], [
    [['grave-hound', 'lamplighter', 'weeper'], ['grave-hound', 'grave-hound', 'weeper']],
    [['hearse-bearer', 'weeper', 'grave-hound'], ['grave-hound', 'lamplighter', 'hearse-bearer', 'weeper']]
  ], [
    [['ash-crawler', 'kiln-thrall', 'cinder-sentinel'], ['ash-crawler', 'ash-crawler', 'cinder-sentinel']],
    [['bone-furnace', 'cinder-sentinel', 'ash-crawler'], ['ash-crawler', 'kiln-thrall', 'bone-furnace', 'cinder-sentinel']]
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
