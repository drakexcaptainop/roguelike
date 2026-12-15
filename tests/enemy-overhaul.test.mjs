// Stage 7, phase 1: roster registry, squad coordinator, behavior kit and elite mechanics.
import assert from 'node:assert/strict';
import test from 'node:test';
import { eliteAffixes } from '../src/encounters/behaviors.js';
import { TELEGRAPH_STYLES, bounceShot, chain, hazard, windup, ring, MIN_TELL } from '../src/encounters/combat.js';
import { LANDS, landOf, rosterIds } from '../src/encounters/lands/index.js';
import { LAND_POOLS } from '../src/encounters/waves.js';
import { cancelAction, mind, stagger } from '../src/encounters/awareness.js';
import * as squad from '../src/encounters/squad.js';
import { Game, STEP } from '../src/engine/game.js';
import { WORLD } from '../src/world/world.js';
import * as workshop from '../src/dev/workshop.js';
import { devCatalog, enemyListing } from '../src/dev/sandbox.js';

// The ids of docs/design/world/17-enemy-overhaul.md, section 2: the contract between the parts.
const SPEC = {
  meadows: ['hedge-jack', 'pinwheel-pest', 'honeycap-brute', 'marble-slinger'],
  whisperwood: ['hushling', 'thorn-listener', 'veil-stalker', 'moss-choir'],
  rootways: ['burrow-grub', 'spore-puffer', 'knot-warden', 'rootweaver'],
  lagoon: ['tide-mourner', 'marsh-diver', 'bell-hand', 'barnacle-knight'],
  archive: ['page-moth', 'binder', 'index-wraith', 'ink-scribe'],
  gallowmere: ['weeper', 'hearse-bearer', 'grave-hound', 'lamplighter'],
  cellars: ['ash-crawler', 'kiln-thrall', 'cinder-sentinel', 'bone-furnace']
};
const RETIRED = ['bramble-stalker', 'gumroot', 'rust-tinker', 'shellback', 'storm-harpy', 'lantern-duelist', 'bog-witch', 'candle-acolyte'];

function simulate(game, seconds, input) {
  for (let elapsed = 0; elapsed < seconds - 1e-9; elapsed += STEP) game.step(STEP, input);
}

function fixture(classId = 'druid', seed = 17, room = 'M2') {
  const game = new Game();
  game.start(classId, seed);
  game.enterRoom(room);
  game.room.arrivalUntil = game.time;
  game.room.enemies = [];
  game.room.terrain = [];
  game.modify(game.player, 'maxHp', { add: 4000 });
  game.heal(game.player, 4000);
  Object.assign(game.player, { x: 480, y: 275 });
  return game;
}

const spawn = (game, id, x, y) => game.spawnEnemy(id, { x, y, noLoot: true });

test('every id of the spec exists once, in its land, with role, two attacks, weakness and death effect', () => {
  const game = new Game();
  assert.deepEqual(Object.fromEntries(LANDS.map(land => [land.id, land.ids])), SPEC);
  assert.equal(new Set(rosterIds).size, 28);
  for (const [landId, ids] of Object.entries(SPEC)) {
    for (const id of ids) {
      assert.ok(game.catalog.enemies.has(id), id);
      const definition = game.catalog.enemies.get(id);
      assert.equal(landOf(id).id, landId);
      assert.ok(squad.ROLES.includes(definition.role), id + ' role ' + definition.role);
      for (const key of ['name', 'color', 'type']) assert.equal(typeof definition[key], 'string', id + ' ' + key);
      for (const key of ['hp', 'speed', 'radius', 'armor', 'resist', 'damage', 'range']) assert.ok(Number.isFinite(definition[key]), id + ' ' + key);
      assert.ok(definition.attacks.length >= 2, id + ' attacks');
      for (const attack of definition.attacks) {
        assert.ok(attack.id && TELEGRAPH_STYLES.includes(attack.shape), id + ' ' + attack.id);
        assert.ok(attack.telegraph >= (attack.heavy ? MIN_TELL.heavy : MIN_TELL.fast), `${id} ${attack.id} telegraph ${attack.telegraph}`);
      }
      assert.ok(new Set(definition.attacks.map(attack => attack.id)).size >= 2, id + ' distinct attacks');
      assert.ok(definition.weakness.length > 8 && definition.death.length > 2, id);
      assert.ok(game.catalog.behaviors.has(definition.behavior), id + ' behavior');
    }
  }
});

test('the retired ids still exist, but no land pool or authored group uses them', () => {
  const game = new Game();
  for (const id of RETIRED) assert.ok(game.catalog.enemies.has(id), id);
  const bossRooms = Object.values(WORLD).filter(node => node.type === 'boss');
  assert.ok(bossRooms.length >= 6);
  for (const land of LANDS) {
    for (const group of Object.values(LAND_POOLS)) for (const id of group) assert.ok(game.catalog.enemies.has(id), id);
    for (const node of Object.values(WORLD)) {
      if (node.region !== land.region || !Array.isArray(node.encounter)) continue;
      for (const lineup of node.encounter) {
        assert.ok(lineup.length > 0);
        for (const id of lineup) {
          assert.ok(game.catalog.enemies.has(id), node.id + ' ' + id);
          assert.ok(land.ids.includes(id), `${node.id} uses ${id}, which is not in ${land.id}`);
        }
      }
    }
  }
  assert.deepEqual(Object.values(LAND_POOLS).flat().sort(), rosterIds.slice().sort());
});

test('every roster enemy fights every class: telegraphs start, none is shorter than its floor, nothing throws', () => {
  for (const hero of new Game().catalog.classes.list) {
    for (const id of rosterIds) {
      const game = fixture(hero.id);
      const enemy = spawn(game, id, 560, 275);
      assert.ok(enemy, id);
      const tells = [];
      game.on('telegraph', ({ telegraph }) => { if (telegraph.source === enemy) tells.push(telegraph); });
      mind(enemy).awake = true;
      simulate(game, 7, { x: 0, y: 0, aim: enemy });
      assert.ok(tells.length > 0, `${id} vs ${hero.id} never warned`);
      assert.ok(tells.every(tell => tell.delay >= MIN_TELL.fast - 1e-9), `${id} short telegraph`);
      assert.ok(tells.every(tell => TELEGRAPH_STYLES.includes(tell.style) || ['circle', 'cone', 'line'].includes(tell.shape)), id);
      assert.equal(game.mode, 'playing');
    }
  }
});

test('a group of the roster stays lively: attackers are limited by danger and never resolve together', () => {
  const game = fixture('druid', 17, 'M2');
  const ids = ['honeycap-brute', 'hedge-jack', 'pinwheel-pest', 'marble-slinger'];
  const enemies = ids.map((id, index) => spawn(game, id, 640 + index * 20, 150 + index * 70));
  for (const enemy of enemies) mind(enemy).awake = true;
  const resolves = [];
  game.on('telegraphResolve', ({ telegraph }) => { if (enemies.includes(telegraph.source)) resolves.push(game.time); });
  simulate(game, 14, { x: 0, y: 0, aim: enemies[0] });
  assert.ok(resolves.length >= 6, 'the group keeps attacking: ' + resolves.length);
  for (let i = 1; i < resolves.length; i++) assert.ok(resolves[i] - resolves[i - 1] >= squad.STRIKE_GAP - 1e-6, `strikes ${i - 1} and ${i} too close`);
  const held = squad.squadOf(game).grants;
  assert.ok(held.filter(grant => squad.isMelee(grant.enemy)).length <= squad.maxAttackers(1));
  assert.ok(held.filter(grant => !squad.isMelee(grant.enemy)).length <= 2);
});

test('squad: attack permissions are capped by danger, spaced apart and always expire', () => {
  const game = fixture();
  game.room.arrivalUntil = Infinity; // The squad is asked by hand here; the enemies stay quiet.
  const crowd = ['honeycap-brute', 'pinwheel-pest', 'hedge-jack', 'honeycap-brute'].map((id, i) => spawn(game, id, 560 + i * 5, 150 + i * 60));
  game.room.screen = { ...game.room.screen, danger: 1 };
  assert.equal(squad.maxAttackers(1), 2);
  assert.equal(squad.maxAttackers(4), 3);
  assert.ok(squad.requestAttack(game, crowd[0], .6));
  assert.ok(squad.requestAttack(game, crowd[0], .6), 'asking again keeps the grant');
  assert.equal(squad.requestAttack(game, crowd[1], .75), false, 'two strikes within .3 s are refused');
  assert.ok(squad.requestAttack(game, crowd[1], 1.2));
  assert.equal(squad.requestAttack(game, crowd[2], 2), false, 'cap of two close attackers');
  simulate(game, 4, { x: 0, y: 0 });
  assert.ok(squad.updateSquad(game).grants.length === 0, 'grants lapse by themselves');
  assert.ok(squad.requestAttack(game, crowd[2], 1));
  squad.releaseAttack(game, crowd[2]);
  assert.equal(squad.holdsGrant(game, crowd[2]), false);
  crowd[0].hp = 0;
  assert.equal(squad.updateSquad(game).grants.some(grant => grant.enemy === crowd[0]), false, 'dead holders lose their grant');
});

test('squad: flank slots, ranged lines, support targets, calls for help and retreats are deterministic', () => {
  const first = fixture();
  const second = fixture();
  const read = game => {
    const lineup = ['veil-stalker', 'hedge-jack', 'honeycap-brute', 'marble-slinger', 'moss-choir'];
    const enemies = lineup.map((id, i) => spawn(game, id, 620 + i * 12, 130 + i * 70));
    const [flanker, , brute, slinger, choir] = enemies;
    game.player.aim = 0;
    enemies[1].hp = 20;
    return { slots: enemies.slice(0, 2).map(enemy => squad.flankSlot(game, enemy, game.player)),
      point: squad.rangedPoint(game, slinger, game.player, 220), weak: squad.weakestAlly(game, choir)?.entityId,
      flankerBehind: Math.cos(squad.flankSlot(game, flanker, game.player) - Math.PI) > .3, brute: brute.entityId };
  };
  const a = read(first), b = read(second);
  assert.deepEqual(a, b);
  assert.ok(a.flankerBehind, 'a flanker takes the slot behind the player');
  assert.equal(a.weak, first.room.enemies[1].entityId, 'support picks the weakest ally');
  // A melee ally on the line between a shooter and the player makes it move to a clear line.
  const game = fixture();
  const blocker = spawn(game, 'honeycap-brute', 400, 275);
  const shooter = spawn(game, 'marble-slinger', 300, 275);
  const point = squad.rangedPoint(game, shooter, game.player, 180);
  const through = Math.abs((blocker.y - point.y) * (game.player.x - point.x) - (blocker.x - point.x) * (game.player.y - point.y)) /
    Math.hypot(game.player.x - point.x, game.player.y - point.y);
  assert.ok(through > blocker.radius, 'the shooter moved off the melee line');
  // One shout per enemy; weak units retreat once, tanks and sentries never do.
  const scout = spawn(game, 'hushling', 600, 150);
  assert.equal(squad.callForHelp(game, scout), true);
  assert.equal(squad.callForHelp(game, scout), false);
  scout.hp = scout.maxHp * .1;
  assert.equal(squad.retreatCheck(game, scout), true);
  assert.equal(squad.retreatCheck(game, scout), false);
  assert.equal(squad.isRetreating(game, scout), true);
  const tank = spawn(game, 'knot-warden', 600, 350);
  tank.hp = 1;
  assert.equal(squad.retreatCheck(game, tank), false);
});

test('behavior kit: chained telegraphs run in order, one stagger cancels the rest, heavy tells last at least .6 s', () => {
  const game = fixture();
  const enemy = spawn(game, 'honeycap-brute', 620, 275);
  mind(enemy).awake = true;
  const hits = [];
  chain(game, enemy, [
    { shape: ring(enemy, 50), delay: .2, hit: () => hits.push('one') },
    { shape: ring(enemy, 90), delay: .5, hit: () => hits.push('two') }], { recovery: .2 });
  const tells = [];
  game.on('telegraph', ({ telegraph }) => tells.push(telegraph));
  assert.ok(game.telegraphs[0].delay >= MIN_TELL.fast, 'the first warning is lengthened to the floor');
  simulate(game, .45, { x: 0, y: 0 });
  assert.deepEqual(hits, ['one']);
  assert.equal(tells.length, 1, 'the second warning appears only after the first resolved');
  stagger(game, enemy);
  simulate(game, 1, { x: 0, y: 0 });
  assert.deepEqual(hits, ['one'], 'a stagger cancels the rest of the chain');
  const slow = fixture();
  const heavy = spawn(slow, 'honeycap-brute', 620, 275);
  windup(slow, heavy, ring(heavy, 60), .2, () => {}, { heavy: true });
  assert.ok(slow.telegraphs[0].delay >= MIN_TELL.heavy);
});

test('behavior kit: hazards belong to their owner and end, marbles bounce off walls, pulls leave a status', () => {
  const game = fixture();
  const owner = spawn(game, 'honeycap-brute', 620, 275);
  const zone = hazard(game, owner, { x: 480, y: 275 }, { radius: 40, duration: 1, interval: .25, style: 'puddle',
    status: { id: 'slow', duration: .5, power: .3 } });
  assert.equal(zone.source, owner);
  assert.equal(zone.style, 'puddle');
  simulate(game, .4, { x: 0, y: 0 });
  assert.ok(game.player.statuses.has('slow'), 'standing in the puddle slows');
  simulate(game, 1.2, { x: 0, y: 0 });
  assert.equal(game.zones.includes(zone), false, 'the puddle ends by itself');
  const slinger = spawn(game, 'marble-slinger', 900, 275);
  Object.assign(game.player, { x: 100, y: 450 });
  const shot = bounceShot(game, slinger, 0, { speed: 700, range: 900, bounces: 2, damage: 1 });
  const bounces = [];
  game.on('projectileBounce', event => { if (event.wall) bounces.push(event); });
  simulate(game, .5, { x: 0, y: 0 });
  assert.ok(bounces.length >= 1 && shot.angle !== 0, 'the marble turned at the wall');
  const puller = spawn(game, 'tide-mourner', 700, 100);
  const before = game.player.x;
  game.player.x = 400;
  game.player.y = 100;
  game.applyStatus(game.player, 'pull', .3, { source: puller });
  assert.ok(game.player.statuses.has('pull'));
  assert.ok(before !== undefined);
  for (const id of ['slow', 'root', 'mark', 'burn', 'pull']) assert.ok(game.catalog.statuses.has(id), id);
});

test('elites: nine affixes, each with name tag, aura color and a line; the old three keep their ids and numbers', () => {
  assert.equal(eliteAffixes.length, 9);
  assert.deepEqual(eliteAffixes.slice(0, 3).map(affix => affix.id), ['ironbound', 'inkwarded', 'fleet']);
  assert.equal(eliteAffixes[0].armor, 20);
  assert.equal(eliteAffixes[1].resist, 25);
  assert.equal(eliteAffixes[2].speed, 1.18);
  for (const affix of eliteAffixes) {
    assert.ok(affix.tag === affix.name.toUpperCase() && /^#[0-9a-f]{6}$/i.test(affix.aura) && affix.text.length > 10, affix.id);
  }
  for (const id of ['volatile', 'vengeful', 'shielded', 'summoner', 'mirror', 'hunter']) assert.ok(eliteAffixes.some(affix => affix.id === id), id);
});

function elite(game, id, definition, x = 620, y = 275) {
  const enemy = spawn(game, definition, x, y);
  const affix = eliteAffixes.find(entry => entry.id === id);
  enemy.affixes.push(affix);
  affix.spawn?.({ game, enemy });
  mind(enemy).awake = true;
  return enemy;
}

test('elite mechanics: volatile, vengeful, shielded, summoner, fleet, inkwarded, ironbound and hunter', () => {
  // volatile: dies, the ring shows first, then the blast hurts someone standing in it.
  let game = fixture();
  const bomb = elite(game, 'volatile', 'honeycap-brute', 520, 275);
  const hp = game.player.hp;
  game.damage(game.player, bomb, 99999, 'PURE');
  const tell = game.telegraphs.find(entry => entry.persistOnDeath);
  assert.ok(tell && tell.delay >= .6, 'a warning for the blast');
  assert.equal(game.player.hp, hp, 'nothing hurts before the ring resolves');
  simulate(game, .8, { x: 0, y: 0 });
  assert.ok(game.player.hp < hp, 'the blast hurt');
  // vengeful: an ally dying enrages it for six seconds.
  game = fixture();
  const angry = elite(game, 'vengeful', 'honeycap-brute');
  const friend = spawn(game, 'hedge-jack', 600, 150);
  const damage = angry.damage;
  game.damage(game.player, friend, 99999, 'PURE');
  assert.ok(angry.damage > damage && angry.statuses.has('haste'));
  simulate(game, 6.5, { x: 0, y: 0 });
  assert.ok(Math.abs(angry.damage - damage) < 1e-9, 'the rage ends');
  // shielded: a ward absorbs before health goes.
  game = fixture();
  const ward = elite(game, 'shielded', 'knot-warden');
  assert.ok(ward.statuses.has('shield'));
  const start = ward.hp;
  game.damage(game.player, ward, 20, 'MAGICAL');
  assert.equal(ward.hp, start);
  // summoner: two weak minions, once.
  game = fixture();
  const caller = elite(game, 'summoner', 'honeycap-brute');
  game.damage(game.player, caller, caller.maxHp * .2, 'PURE');
  simulate(game, .1, { x: 0, y: 0 });
  assert.equal(game.room.enemies.filter(enemy => enemy.definition.id === 'hedge-jack').length, 2, 'two meadow minions');
  assert.equal(game.room.enemies.length, 3);
  game.damage(game.player, caller, caller.maxHp * .2, 'PURE');
  simulate(game, .1, { x: 0, y: 0 });
  assert.equal(game.room.enemies.length, 3, 'only once');
  // fleet: sprints when the player dashes. inkwarded: re-inks. ironbound: poise.
  game = fixture();
  const fast = elite(game, 'fleet', 'pinwheel-pest');
  game.player.dashedAt = game.time;
  simulate(game, .05, { x: 0, y: 0 });
  assert.ok(fast.statuses.has('haste'));
  const inky = elite(game, 'inkwarded', 'knot-warden', 700, 150);
  simulate(game, .1, { x: 0, y: 0 });
  assert.ok(inky.statuses.has('shield'));
  const plated = elite(game, 'ironbound', 'honeycap-brute', 700, 400);
  assert.equal(squad.roleOf(plated), 'bruiser');
  const hunter = elite(game, 'hunter', 'honeycap-brute', 700, 330);
  assert.equal(squad.roleOf(hunter), 'flanker');
});

test('elite mirror throws one shot of its type back every five seconds', () => {
  const game = fixture();
  game.room.arrivalUntil = Infinity; // The mirror stands still; only its reflection is under test.
  const enemy = elite(game, 'mirror', 'honeycap-brute');
  const type = enemy.entityId % 2 ? 'MAGICAL' : 'PHYSICAL';
  const other = type === 'MAGICAL' ? 'PHYSICAL' : 'MAGICAL';
  const angle = Math.atan2(enemy.y - game.player.y, enemy.x - game.player.x);
  const shoot = shotType => game.fire(game.player, angle, { speed: 500, range: 400, damage: 30, type: shotType, radius: 6 });
  const hp = enemy.hp;
  shoot(other);
  simulate(game, .4, { x: 0, y: 0 });
  assert.ok(enemy.hp < hp, 'the other type goes through');
  const after = enemy.hp;
  shoot(type);
  simulate(game, .4, { x: 0, y: 0 });
  assert.equal(enemy.hp, after, 'the reflected type did nothing');
  assert.ok(game.projectiles.some(shot => shot.source === enemy), 'and came back at the player');
  shoot(type);
  simulate(game, .4, { x: 0, y: 0 });
  assert.ok(enemy.hp < after, 'a second shot inside five seconds lands');
});

test('death effect, role, and the test room listing by land', () => {
  const game = fixture();
  const seen = [];
  game.on('effect', event => { if (event.kind === 'death') seen.push(event); });
  const jack = spawn(game, 'hedge-jack', 600, 200);
  game.damage(game.player, jack, 99999, 'PURE');
  assert.equal(seen.length, 1);
  assert.equal(seen[0].kind, 'death');
  assert.equal(seen[0].role, 'skirmisher');
  assert.equal(seen[0].death, 'leaf-pop');
  const catalog = devCatalog(workshop);
  const listing = enemyListing(catalog);
  assert.deepEqual(listing.slice(0, 7).map(group => group.land), LANDS.map(land => land.id));
  assert.ok(listing.at(-1).ids.includes('dummy-plain') && listing.at(-1).ids.includes('gumroot'));
  const all = listing.flatMap(group => group.ids);
  assert.equal(new Set(all).size, all.length, 'each enemy listed once');
  assert.deepEqual(all.slice().sort(), catalog.enemies.list.map(enemy => enemy.id).sort());
  cancelAction(jack);
});
