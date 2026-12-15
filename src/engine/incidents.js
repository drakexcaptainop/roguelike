import { INCIDENTS } from '../world/stage-two.js';
import { distance, randomSource } from './math.js';
import { availablePoint } from '../encounters/navigation.js';
import { screenSeed } from '../world/world.js';
import { rollWeaponDrop } from '../encounters/loot.js';

export function eventSite(game, id, center = { x: 623, y: 307 }, size = 12) {
  const site = game.groundPoint(center, size);
  return { id, x: site.x, y: site.y };
}

export function spawnVisitors(game, ids, center, tag) {
  return ids.map((id, index) => {
    if (!game.catalog.enemies.has(id)) return null;
    const want = { x: center.x + (index % 2 ? -1 : 1) * (80 + index * 27), y: center.y - 76 + index * 54 };
    const definition = game.catalog.enemies.get(id);
    const near = availablePoint(game, want, definition.radius, { minimumPlayerDistance: 85 });
    const where = near ?? availablePoint(game, game.groundPoint(want, definition.radius), definition.radius,
      { minimumPlayerDistance: 54 });
    if (!where) return null;
    const enemy = game.spawnEnemy(id, { ...where, noLoot: true });
    if (enemy) enemy.storyFight = tag;
    return enemy;
  }).filter(Boolean);
}

function shuffle(values, random) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const pick = Math.floor(random() * (i + 1));
    [copy[i], copy[pick]] = [copy[pick], copy[i]];
  }
  return copy;
}

export function draftIncidents(world, seed, cycle, excluded) {
  const random = randomSource(screenSeed(seed, 'wanderings', cycle));
  const incidentIds = shuffle(Object.keys(INCIDENTS), random);
  const regions = shuffle(new Set(Object.values(world).map(screen => screen.region)), random);
  const slots = regions.map(region => shuffle(Object.values(world).filter(screen =>
    screen.region === region && !screen.waycairn && !screen.story?.length && !excluded.has(screen.id) &&
    ['quiet', 'combat', 'treasure'].includes(screen.type)), random).slice(0, 2));
  const entries = [];
  for (const index of [0, 1]) {
    for (const group of slots) if (group[index] && incidentIds.length) {
      entries.push({ screen: group[index].id, id: incidentIds.shift(), state: 'waiting', option: 0 });
    }
  }
  return entries;
}

export class Incidents {
  constructor(campaign) {
    this.campaign = campaign;
    this.active = null;
    this.runtime = null;
  }

  get game() { return this.campaign.game; }
  get entries() { return this.campaign.data.incidents; }

  enter(screen) {
    this.active = this.entries.find(entry => entry.screen === screen &&
      ['waiting', 'active'].includes(entry.state));
    this.runtime = null;
    if (!this.active) return;
    if (this.campaign.points(false).length) {
      this.active.state = 'expired';
      this.active = null;
      return;
    }
    if (this.active.state === 'active') this.begin(this.active.option);
    else this.campaign.notice(INCIDENTS[this.active.id].announce);
  }

  feature() {
    const entry = this.active;
    if (!entry || !['waiting', 'active'].includes(entry.state)) return null;
    return eventSite(this.game, 'incident-' + entry.id);
  }

  leave() {
    if (this.active && ['waiting', 'active'].includes(this.active.state)) {
      if (this.active.id === 'caravan' && this.active.state === 'active') {
        this.campaign.notice('The wagon’s bell falls silent.');
      }
      this.active.state = 'expired';
    }
    this.active = null;
    this.runtime = null;
  }

  choose(option) {
    const entry = this.active;
    if (!entry || entry.state !== 'waiting') return false;
    if (option === 'decline') {
      this.leave();
      return true;
    }
    return this.begin(Number(option));
  }

  begin(option) {
    const game = this.game, entry = this.active, encounter = INCIDENTS[entry.id];
    if (!Number.isInteger(option) || !encounter.options[option]) return false;
    if (entry.id === 'shrine') {
      if (game.player.maxHp <= 20 || game.player.infusion === encounter.reward[1]) {
        this.campaign.notice('The shrine refuses the bargain.');
        return false;
      }
      game.player.maxHp -= 10;
      game.player.hp = Math.min(game.player.hp, game.stat(game.player, 'maxHp'));
      this.finish();
      return true;
    }
    if (entry.id === 'traveler' && option === 0) {
      if (!game.flask.charges) {
        this.campaign.notice('The flask is empty.');
        return false;
      }
      game.flask.charges--;
      this.campaign.notice('The traveler drinks, leaves a few echoes and vanishes into the grass.');
      this.finish(false);
      return true;
    }
    if (entry.id === 'traveler') this.campaign.notice('The purse is tied to a snare. The leaves move.');
    if (entry.id === 'caravan' && option === 1) {
      this.finish(false, ['echoes', 24]);
      this.campaign.notice('The crate held a few echoes. The raiders took the wagon.');
      return true;
    }
    entry.state = 'active';
    entry.option = option;
    const center = this.feature();
    const tag = 'incident-' + entry.id;
    const enemies = spawnVisitors(game, encounter.enemies ?? ['lantern-duelist'], center, tag);
    this.runtime = { center, tag, escort: null, guard: null };
    if (entry.id === 'mirror' && enemies.length) {
      const mirror = enemies[0], hero = game.player.definition;
      mirror.definition = { ...mirror.definition, id: 'mirror-stranger', name: 'Mirror Stranger', color: '#b5a3e9' };
      mirror.appearance = hero.id;
      mirror.damage = 0;
      const weapon = game.equippedWeapon();
      mirror.mirrorWeapon = { ...weapon, damage: weapon.damage * .6 };
      mirror.mirrorSlots = game.player.slots.filter(Boolean).map(slot => ({ id: slot.id, level: slot.level }));
      mirror.mirrorStrikeAt = game.time + 1;
      this.campaign.specialCombatants.push(mirror);
    }
    if (entry.id === 'child') {
      this.runtime.destination = game.groundPoint({ x: 253, y: 328 }, 13);
      this.runtime.escort = this.campaign.companion('echo', center, { hp: 38, speed: 119, damage: 0, radius: 11 });
    } else if (entry.id === 'caravan') {
      this.runtime.guard = this.campaign.companion('caravan-trader', center, { hp: 47, speed: 0, damage: 0 });
    }
    if (entry.id === 'moonfall') this.runtime.pulseAt = game.time + 2.2;
    if (entry.id === 'chest') this.campaign.notice('The lid lifts. The grass answers in three voices.');
    game.emit('campaignScene', { screen: game.room.screen.id });
    return true;
  }

  update() {
    if (this.active?.state !== 'active' || !this.runtime) return;
    const game = this.game, runtime = this.runtime;
    const raiders = game.room.enemies.filter(enemy => enemy.hp > 0 && enemy.storyFight === runtime.tag);
    const remaining = raiders.length > 0;
    if (runtime.guard?.hp > 0 && (runtime.raidAt ?? game.time) <= game.time) {
      const raider = raiders.find(enemy => distance(enemy, runtime.guard) < 116 && game.lineOfSight(enemy, runtime.guard));
      if (raider) {
        runtime.raidAt = game.time + 1.65;
        game.damage(raider, runtime.guard, 12, 'PHYSICAL');
      }
    }
    if ((runtime.escort && runtime.escort.hp <= 0) || (runtime.guard && runtime.guard.hp <= 0)) {
      this.active.state = 'expired';
      this.campaign.notice('The chance to help has passed.');
      game.save();
      return;
    }
    if (runtime.pulseAt && runtime.pulseAt <= game.time && remaining) {
      runtime.pulseAt = game.time + 3.2;
      const source = { side: 'terrain', hp: 1 };
      const center = runtime.center;
      game.telegraph(source, { ...center, radius: 71, delay: .8, color: '#a6dfff', onResolve() {
        if (distance(game.player, center) < 71 + game.player.radius) game.damage(source, game.player, 16, 'MAGICAL');
      } });
    }
    if (runtime.escort) {
      if (distance(game.player, runtime.destination) < 66 && distance(runtime.escort, runtime.destination) < 62) this.finish();
    } else if (!remaining) this.finish();
  }

  finish(announce = true, alternateReward) {
    const entry = this.active;
    if (!entry || !['waiting', 'active'].includes(entry.state)) return;
    entry.state = 'resolved';
    const { reward, name } = INCIDENTS[entry.id];
    this.campaign.reward(...(alternateReward ?? reward));
    if (entry.id === 'chest' && this.runtime) {
      const game = this.game;
      const random = randomSource(screenSeed(game.seed, entry.screen + '-singing-chest', game.cycle));
      game.addDrop(rollWeaponDrop(random, 'chest'), this.runtime.center);
      game.keepDrops();
    }
    if (announce) this.campaign.notice(name + ' · Resolved');
    if (this.runtime?.escort) this.runtime.escort.hp = 0;
    if (this.runtime?.guard) this.runtime.guard.hp = 0;
    this.campaign.game.save();
  }
}
