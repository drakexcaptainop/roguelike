import { emptyCampaign, validCampaign } from './campaign.js';
import { STAGE_TWO_NOTES } from '../world/stage-two.js';
import { JOURNAL_NOTES } from '../world/story.js';
import { BOUNDS } from '../world/layouts.js';
import { qualities } from '../heroes/weapons.js';

export const SAVE_KEY = 'hollow-cairn-journey';
const VERSION = 1;
const STAT_KEYS = ['maxHp', 'speed', 'armor', 'resist', 'damage'];
const WORLD_LISTS = ['lit', 'visited', 'cleared', 'claimedTreasure'];
const ID_LISTS = ['openedGates', 'deadBosses', 'movementAbilities', 'relics'];
const integer = (value, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(value) && value >= min && value <= max;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const unique = (list, valid) => Array.isArray(list) && list.every(valid) && new Set(list).size === list.length;
const point = value => value && value.x >= BOUNDS.left && value.x <= BOUNDS.right &&
  value.y >= BOUNDS.top && value.y <= BOUNDS.bottom && Number.isFinite(value.x) && Number.isFinite(value.y);

export function encodeJourney(game) {
  const { player } = game;
  const saved = {
    version: VERSION, classId: player.definition.id, seed: game.seed,
    hp: game.mode === 'dead' ? game.stat(player, 'maxHp') : player.hp,
    stats: Object.fromEntries(STAT_KEYS.map(key => [key, player[key]])),
    slots: player.slots.map(slot => slot && { id: slot.id, level: slot.level }),
    weapon: { ...player.weapon }, infusion: player.infusion,
    satchel: [...player.learned], relics: [...player.relics], checkpoint: game.checkpoint,
    flask: { ...game.flask }, echoes: game.echoes, echoMarker: game.echoMarker && { ...game.echoMarker },
    cycle: game.cycle, kills: game.kills, dialogueFlags: { ...game.dialogueFlags },
    movementSkill: game.movementSkill, moonShards: [...game.moonShards],
    journal: [...game.journal], campaign: structuredClone(game.campaign.data), forgeHealthPurchases: game.forgeHealthPurchases,
    groundDrops: [...game.groundDrops].map(([id, drops]) =>
      [id, drops.map(({ kind, id, x, y, quality, permanent }) => ({
        kind, id, x, y, ...(kind === 'weapon' ? { quality } : {}), ...(permanent ? { permanent: true } : {})
      }))])
  };
  saved.claimedCaches = [...game.claimedCaches];
  for (const key of [...WORLD_LISTS, ...ID_LISTS.slice(0, -1)]) saved[key] = [...game[key]];
  return saved;
}

export function decodeJourney(raw, world, catalog) {
  let data;
  try {
    data = typeof raw === 'string' ? JSON.parse(raw) : structuredClone(raw);
  } catch {
    return null;
  }
  const screen = id => typeof id === 'string' && Object.hasOwn(world, id);
  const ability = (id, level) => catalog.abilities.has(id) && integer(level, 1, catalog.abilities.get(id).maxLevel);
  if (object(data) && !Object.hasOwn(data, 'movementAbilities')) data.movementAbilities = [];
  if (!object(data) || data.version !== VERSION || !catalog.classes.has(data.classId) ||
    !integer(data.seed, 0, 4294967295) || !integer(data.cycle) || !integer(data.kills) || !integer(data.echoes) ||
    !Number.isFinite(data.hp) || data.hp <= 0 || !object(data.stats) ||
    !STAT_KEYS.every(key => Number.isFinite(data.stats[key])) || data.stats.maxHp <= 0 || data.stats.speed <= 0 ||
    !screen(data.checkpoint) || !world[data.checkpoint].waycairn ||
    !object(data.flask) || !integer(data.flask.max, 3, 6) || !integer(data.flask.charges, 0, data.flask.max) ||
    !object(data.dialogueFlags) || !WORLD_LISTS.every(key => unique(data[key], screen)) ||
    !unique(data.lit, id => screen(id) && world[id].waycairn) ||
    !data.lit.includes(data.checkpoint) || !data.visited.includes(data.checkpoint) ||
    !unique(data.deadBosses, id => catalog.bosses.has(id)) || !unique(data.relics, id => catalog.relics.has(id)) ||
    !unique(data.openedGates, id => typeof id === 'string') || !unique(data.movementAbilities, id => typeof id === 'string')) return null;

  // These fields were added after the original v1 journey shipped.
  if (!Object.hasOwn(data, 'weapon')) data.weapon = { id: catalog.classes.get(data.classId).weapon.id, quality: 'standard' };
  if (!Object.hasOwn(data, 'infusion')) data.infusion = null;
  if (!object(data.weapon) || !catalog.weapons.has(data.weapon.id) || !Object.hasOwn(qualities, data.weapon.quality) ||
      (data.infusion !== null && !catalog.infusions.has(data.infusion))) return null;
  data.weapon = { id: data.weapon.id, quality: data.weapon.quality };
  if (!Object.hasOwn(data, 'movementSkill')) data.movementSkill = 'class-dash';
  if (!Object.hasOwn(data, 'moonShards')) data.moonShards = [];
  if (!Object.hasOwn(data, 'journal')) data.journal = [];
  if (!Object.hasOwn(data, 'campaign')) {
    data.campaign = emptyCampaign();
    data.campaign.bram.spot = Object.hasOwn(world, 'T1') ? 'T1' : data.checkpoint;
  }
  // The ferryman arrived with the Lagoon.
  if (object(data.campaign) && !Object.hasOwn(data.campaign, 'oss')) data.campaign.oss = emptyCampaign().oss;
  // Sister Ilse and the black ember arrived with Gallowmere.
  if (object(data.campaign)) for (const key of ['ilse', 'ember', 'smith']) {
    if (!Object.hasOwn(data.campaign, key)) data.campaign[key] = emptyCampaign()[key];
  }
  if (!validCampaign(data.campaign, world, catalog)) return null;
  if (!Object.hasOwn(data, 'claimedCaches')) data.claimedCaches = [];
  const caches = new Set(Object.values(world).flatMap(node => (node.caches ?? []).map(cache => cache.id)));
  if (!unique(data.claimedCaches, id => caches.has(id))) return null;
  if (!Object.hasOwn(data, 'forgeHealthPurchases')) data.forgeHealthPurchases = 0;
  if (!unique(data.journal, id => typeof id === 'string' && (Object.hasOwn(JOURNAL_NOTES, id) || Object.hasOwn(STAGE_TWO_NOTES, id))) ||
    !integer(data.forgeHealthPurchases)) return null;
  if ((data.movementSkill !== 'class-dash' &&
      !(catalog.movement.has(data.movementSkill) && data.movementAbilities.includes(data.movementSkill))) ||
    !unique(data.moonShards, id => catalog.bosses.has(id) && data.deadBosses.includes(id))) return null;

  if (data.echoMarker !== null && (!point(data.echoMarker) || !screen(data.echoMarker.screen) ||
    !integer(data.echoMarker.amount, 1))) return null;
  if (!Array.isArray(data.satchel) || !data.satchel.every(entry => Array.isArray(entry) &&
    entry.length === 2 && ability(...entry))) return null;
  const satchel = new Map(data.satchel);
  if (satchel.size !== data.satchel.length || !Array.isArray(data.slots) || data.slots.length !== 4 ||
    !data.slots.every(slot => slot === null || (object(slot) && ability(slot.id, slot.level) &&
      slot.level === satchel.get(slot.id))) || !unique(data.slots.filter(Boolean).map(slot => slot.id), () => true)) return null;

  const registries = { relic: catalog.relics, item: catalog.items, ability: catalog.abilities,
    weapon: catalog.weapons, infusion: catalog.infusions };
  const validDrop = drop => point(drop) && Object.hasOwn(registries, drop.kind) && registries[drop.kind].has(drop.id) &&
    (drop.kind !== 'weapon' || Object.hasOwn(qualities, drop.quality)) &&
    (!Object.hasOwn(drop, 'permanent') || typeof drop.permanent === 'boolean');
  if (!Array.isArray(data.groundDrops) || !data.groundDrops.every(entry => Array.isArray(entry) &&
    entry.length === 2 && screen(entry[0]) && Array.isArray(entry[1]) && entry[1].every(validDrop)) ||
    !unique(data.groundDrops.map(([id]) => id), screen)) return null;
  // Only restore the permanent stat fields defined by this version.
  data.stats = Object.fromEntries(STAT_KEYS.map(key => [key, data.stats[key]]));
  return data;
}

export function journeySlot(storage) {
  let raw;
  try { raw = storage?.getItem(SAVE_KEY); } catch { /* Session save remains available. */ }
  return {
    get raw() { return raw; },
    get exists() { return raw != null; },
    write(snapshot) {
      raw = JSON.stringify(snapshot);
      try { storage?.setItem(SAVE_KEY, raw); } catch { /* Keep the current session save. */ }
    }
  };
}
