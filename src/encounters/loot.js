import { randomSource, weightedPick } from '../engine/math.js';
import { relics } from './relics/index.js';
import { screenSeed } from '../world/world.js';
import { infusions, rollable, weapons } from '../heroes/weapons.js';

export { relics } from './relics/index.js';

const tiers = ['common', 'rare', 'epic', 'legendary'];
const rarity = weights => Object.fromEntries(tiers.map((tier, i) => [tier, weights[i]]));
export const floorRarities = [
  [75, 25, 0, 0], [65, 30, 5, 0], [56, 35, 9, 0], [48, 36, 15, 1],
  [39, 39, 20, 2], [33, 39, 24, 4]
].map(rarity);

export const items = [
  { id: 'heart-seed', name: 'Heart Seed', icon: '✚', color: '#8ee3a1',
    description: 'A warm seed packed with summer. Restores 18 HP.',
    collect({ game, player }) { game.heal(player, 18); } },
  { id: 'healing-dew', name: 'Healing Dew', icon: '✚', color: '#8ee3a1',
    description: 'Dew gathered before the first bells. Restores 24% of maximum HP.',
    collect({ game, player }) {
      return game.heal(player, game.stat(player, 'maxHp', player.maxHp) * 0.24) > 0;
    } },
  { id: 'lightning-feather', name: 'Lightning Feather', icon: 'ϟ', color: '#cbdfff',
    description: 'The quill hums like an old wire. Increases move and attack speed for 12 seconds.',
    collect({ game, player }) {
      game.modify(player, 'speed', { mult: 1.14, duration: 12, source: 'lightning-feather' });
      game.modify(player, 'attackSpeed', { mult: 1.12, duration: 12, source: 'lightning-feather' });
    } },
  { id: 'moonwax', name: 'Moonwax', icon: '◍', color: '#f3e7b0',
    description: 'A pale nub of candle that never quite cools. Sister Ilse asks for it.',
    collect({ game }) { game.campaign.data.ilse.wax++; } },
  { id: 'black-ember', name: 'Black Ember', icon: '◆', color: '#ff7a3d',
    description: 'The coal the Last Kiln was lit around. It is heavy, and it is still warm.',
    collect({ game }) {
      const plot = game.campaign.data;
      if (plot.ember !== 'none') return false;
      plot.ember = 'carried';
      game.campaign.note('ember-found');
    } },
  { id: 'ward-shard', name: 'Ward Shard', icon: '◇', color: '#b6deff',
    description: 'A chipped piece of the Choir’s protective glass. Grants 22 Ward for 12 seconds.',
    collect({ game, player }) {
      game.applyStatus(player, 'shield', 12, { source: player, power: 22 });
    } }
];

function profile(id, empty, dew, ward, ability, relic) {
  return { id, chance: ability / 100, rarity: floorRarities[0], outcomes: { empty, dew, ward, ability, relic } };
}

function bossTable(id, weights, relicId) {
  return {
    id, boss: true, chance: id === 'last-kiln' ? 0 : 1, rarity: rarity(weights), relic: relicId,
    item: id === 'last-kiln' ? undefined : 'healing-dew'
  };
}

export const dropTables = [
  profile('standard', 37, 12, 5, 43, 3),
  profile('elite', 16, 14, 10, 50, 10),
  bossTable('champion', [64, 33, 3, 0]),
  bossTable('root-surveyor', [0, 85, 15, 0], 'seed-compass'),
  bossTable('drowned-vane', [0, 65, 30, 5], 'counterweight-pin'),
  bossTable('unbound-catalog', [0, 40, 48, 12], 'open-index'),
  bossTable('bell-warden', [0, 35, 50, 15], 'warden-bell'),
  bossTable('last-kiln', [0, 0, 0, 0])
];

const choose = (choices, random) => choices.length ? choices[Math.floor(random() * choices.length)] : null;

const equipmentRates = {
  normal: { weapon: .13, infusion: .09, moon: .01, worn: .52, masterwork: .05 },
  elite: { weapon: .45, infusion: .31, moon: .035, worn: .24, masterwork: .19 },
  boss: { weapon: 1, infusion: .65, moon: .08, worn: 0, masterwork: .44 },
  chest: { moon: .04, worn: .22, masterwork: .17 }
};

export function rollWeaponDrop(random, tier = 'normal', exclude) {
  const { moon, worn, masterwork } = equipmentRates[tier];
  const rare = random() < moon;
  const ordinary = weapons.filter(weapon => !weapon.starterOnly && weapon.id !== 'moon-scythe' && weapon.id !== exclude);
  const id = rare && exclude !== 'moon-scythe' ? 'moon-scythe' : choose(ordinary, random).id;
  const rank = random();
  return { kind: 'weapon', id, quality: rank < worn ? 'worn' : rank >= 1 - masterwork ? 'masterwork' : 'standard' };
}

export function rollEquipment(random, tier) {
  const rates = equipmentRates[tier];
  const drops = [];
  if (random() < rates.weapon) drops.push(rollWeaponDrop(random, tier));
  if (random() < rates.infusion) drops.push({ kind: 'infusion', id: choose(rollable(infusions), random).id });
  return drops;
}

function abilityDrop(abilities, weights, random) {
  const available = abilities.filter(ability => ability.droppable !== false);
  if (!available.length) return null;
  const rows = Object.entries(weights)
    .filter(([rarity, weight]) => weight > 0 && available.some(ability => ability.rarity === rarity))
    .map(([value, weight]) => ({ value, weight }));
  const rarity = weightedPick(rows, random);
  const ability = choose(rarity ? available.filter(ability => ability.rarity === rarity) : available, random);
  return { kind: 'ability', id: ability.id };
}

export function rollDrops(table, abilities, random, {
  guaranteedAbility = false, floor = 1, pity, relics: availableRelics = [], poolCapped = false
} = {}) {
  if (pity && poolCapped) pity.exhausted = true;
  const shouldPity = pity && !pity.exhausted;
  const forceAbility = guaranteedAbility || (shouldPity && (pity.misses ?? 0) >= 9);
  const drops = [];
  if (table.boss) {
    if (!table.chance) return drops;
    const ability = abilityDrop(abilities, table.rarity, random);
    if (ability) drops.push(ability);
    drops.push({ kind: 'item', id: table.item });
    if (table.relic) drops.push({ kind: 'relic', id: table.relic });
  } else if (table.outcomes) {
    const possible = availableRelics.filter(relic => !relic.boss && floor >= relic.minFloor);
    const { empty, relic, ...other } = table.outcomes;
    const outcome = forceAbility && abilities.some(ability => ability.droppable !== false) ? 'ability' :
      weightedPick(Object.entries({ empty: empty + (possible.length ? 0 : relic),
        ...other, relic: possible.length ? relic : 0 }).map(([value, weight]) => ({ value, weight })), random);
    if (outcome === 'ability') {
      const drop = abilityDrop(abilities, floorRarities[Math.max(0, Math.min(floorRarities.length - 1, floor - 1))], random);
      if (drop) drops.push(drop);
    }
    if (outcome === 'dew') drops.push({ kind: 'item', id: 'healing-dew' });
    if (outcome === 'ward') drops.push({ kind: 'item', id: 'ward-shard' });
    if (outcome === 'relic') drops.push({ kind: 'relic', id: choose(possible, random).id });
  } else {
    if (forceAbility || random() < table.chance) {
      const ability = abilityDrop(abilities, table.rarity, random);
      if (ability) drops.push(ability);
    }
    if (table.item && random() < table.itemChance) drops.push({ kind: 'item', id: table.item });
  }
  if (shouldPity) {
    if (drops.some(drop => drop.kind === 'ability')) pity.misses = 0;
    else if (!table.boss) pity.misses = Math.min(9, (pity.misses ?? 0) + 1);
  }
  return drops;
}

export function createRewardState() {
  return { pity: { misses: 0, exhausted: false }, streams: new Map(), equipment: new Map() };
}

export function rollEnemyRewards({ game, enemy, guaranteedAbility, state, floorDrops = game.drops }) {
  if (enemy.noLoot || enemy.isSummon) return [];
  const { id: stream, danger } = game.room.screen;
  let random = state.streams.get(stream);
  if (!random) {
    random = randomSource(screenSeed(game.seed ^ 0x825fd73a, stream, game.cycle));
    state.streams.set(stream, random);
  }
  const { player, catalog } = game;
  const reserved = kind => new Set(floorDrops.filter(drop => drop.kind === kind).map(drop => drop.id));
  const cards = reserved('ability');
  const reservedRelics = reserved('relic');
  const candidates = (catalog.relics?.list ?? relics).filter(relic =>
    !player.relics?.has(relic.id) && !reservedRelics.has(relic.id));
  const table = catalog.dropTables.get(enemy.definition.loot);
  const drops = rollDrops(table, catalog.abilities.list.filter(ability => !cards.has(ability.id)), random, {
    guaranteedAbility, floor: Math.max(1, danger), pity: state.pity, relics: candidates
  }).filter(drop => drop.kind !== 'relic' || candidates.some(relic => relic.id === drop.id));
  if (enemy.definition.id === 'storm-harpy') drops.push({ kind: 'item', id: 'lightning-feather' });
  if (!state.equipment.has(stream)) {
    state.equipment.set(stream, randomSource(screenSeed(game.seed ^ 0x42a9395d, stream, game.cycle)));
  }
  drops.push(...rollEquipment(state.equipment.get(stream), enemy.isBoss ? 'boss' :
    enemy.affixes?.length || table.id === 'elite' ? 'elite' : 'normal'));
  return drops;
}
