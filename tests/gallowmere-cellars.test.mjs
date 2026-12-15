import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, STEP } from '../src/engine/game.js';
import { decodeJourney } from '../src/engine/journey-save.js';
import { distance } from '../src/engine/math.js';
import { ferryDestinations } from '../src/engine/ferry.js';
import { infusions } from '../src/heroes/weapons.js';
import { rollEquipment } from '../src/encounters/loot.js';
import { randomSource } from '../src/engine/math.js';
import * as workshop from '../src/dev/workshop.js';
import { devCatalog, Sandbox } from '../src/dev/sandbox.js';
import { DIRECTION, OPPOSITE, WORLD, doorway, exitAvailable, screenEncounter } from '../src/world/world.js';

const CLASSES = ['rogue', 'priest', 'warlock', 'druid'];
const NEW = Object.values(WORLD).filter(node => 'GK'.includes(node.id[0]));
const data = game => game.campaign.data;

function begin(classId = 'rogue') {
  const game = new Game();
  game.start(classId, 513);
  return game;
}

function frames(game, count, input) {
  for (let i = 0; i < count; i++) game.step(STEP, input);
}

function clear(game) {
  for (let pass = 0; pass < 8 && game.room.enemies.length; pass++) {
    for (const enemy of [...game.room.enemies]) {
      enemy.untargetable = false;
      enemy.invulnerable = 0;
      game.damage(game.player, enemy, enemy.maxHp * 100, 'PURE');
    }
    game.step(STEP);
  }
}

function enter(game, id, arrival) {
  game.setMode('playing');
  game.enterRoom(id, arrival);
}

function examine(game, id) {
  game.setMode('playing');
  const point = [...game.campaign.points(), ...(game.room.screen.story ?? [])].find(entry => entry.id === id);
  assert.ok(point, id + ' on ' + game.room.screen.id);
  Object.assign(game.player, { x: point.x, y: point.y });
  assert.equal(game.interact(), true, id);
}

function answer(game, text) {
  const index = game.dialogue.node.replies.findIndex(reply => reply.text.startsWith(text));
  assert.ok(index >= 0, text + ' in ' + game.dialogue.node.replies.map(reply => reply.text).join(' | '));
  assert.equal(game.reply(index), true, text);
}

function reload(game) {
  const restored = new Game();
  assert.ok(restored.load(JSON.stringify(game.snapshot())));
  return restored;
}

function reachable(movements, gates = new Set()) {
  const found = new Set(), queue = ['T3'];
  while (queue.length) {
    const id = queue.shift();
    if (found.has(id)) continue;
    found.add(id);
    for (const [dir, exit] of Object.entries(WORLD[id].exits)) {
      if (exitAvailable(WORLD, WORLD[id], dir, gates, movements)) queue.push(exit.to);
    }
  }
  return found;
}

test('the two regions have 20 screens, every exit has a matching return, and the grid is tidy', () => {
  assert.equal(NEW.filter(node => node.id[0] === 'G').length, 12);
  assert.equal(NEW.filter(node => node.id[0] === 'K').length, 8);
  const spots = new Set();
  for (const node of NEW) {
    assert.equal(node.region, node.id[0] === 'G' ? 'gallowmere' : 'bone-cellars');
    assert.equal(node.danger, node.id[0] === 'G' ? 3 : 4);
    assert.equal(node.layer, node.id[0] === 'G' ? 'surface' : 'under');
    const key = node.layer + node.x + ',' + node.y;
    assert.ok(!spots.has(key), 'no two screens share ' + key);
    spots.add(key);
    for (const [dir, exit] of Object.entries(node.exits)) {
      if (exit.closed && !WORLD[exit.to]) continue;
      const other = WORLD[exit.to];
      assert.equal(other.exits[OPPOSITE[dir]].to, node.id, node.id + ' ' + dir);
      const [dx, dy] = DIRECTION[dir];
      assert.deepEqual([other.x, other.y], [node.x + dx, node.y + dy], node.id + ' ' + dir);
    }
  }
  const gate = { ...WORLD.W9.exits.east };
  assert.equal(gate.to, 'G1');
  assert.equal(WORLD.G1.exits.west.to, 'W9');
  assert.equal(WORLD.G11.exits.north.to, 'G8');
  assert.equal(WORLD.K8.exits.up.to, 'G11');
  assert.equal(WORLD.K1.exits.up.to, 'G8');
});

test('every screen is reachable with the right movements, and both bosses need none', () => {
  const plain = reachable(new Set());
  assert.ok(plain.has('G11') && plain.has('K7'));
  for (const id of ['G9', 'G12', 'K6']) assert.ok(!plain.has(id), id);
  assert.ok(reachable(new Set(['root-leap'])).has('G12'));
  assert.ok(reachable(new Set(['grapple'])).has('G9') && !reachable(new Set(['grapple'])).has('G12'));
  assert.ok(reachable(new Set(['blink'])).has('K6'));
  assert.ok(reachable(new Set(['gale-glide'])).has('G9'), 'Gale Glide crosses what Grapple does');
  const everything = reachable(new Set(['root-leap', 'tide-dive', 'blink', 'grapple']),
    new Set(['bell-lift', 'cinder-chute']));
  for (const node of NEW) assert.ok(everything.has(node.id), node.id);
  // Each movement has at least one use here, and nothing needs Gale Glide alone.
  const uses = new Set();
  for (const node of NEW) {
    for (const exit of Object.values(node.exits)) if (exit.lock) uses.add(exit.lock === 'gap' ? 'root-leap' : exit.lock);
    for (const { lock } of node.locks ?? []) uses.add(lock);
  }
  for (const lock of ['root-leap', 'blink', 'grapple', 'tide-dive']) assert.ok(uses.has(lock), lock);
  assert.ok(!uses.has('gale-glide'));
});

test('old lands gain a Grapple cache in M5 and a Root Leap cache in W7, seen from the start, never blocking', () => {
  for (const [screen, lock, id] of [['M5', 'grapple', 'cache-m5'], ['W7', 'root-leap', 'cache-w7']]) {
    const node = WORLD[screen];
    assert.deepEqual(node.locks.map(entry => entry.lock), [lock]);
    assert.equal(node.caches[0].id, id);
    assert.ok(reachable(new Set()).has(screen));
    const game = begin();
    enter(game, screen);
    clear(game);
    for (const exit of Object.keys(node.exits)) {
      Object.assign(game.player, doorway(node, exit, 20));
      assert.ok(game.isWalkable(game.player, game.player.radius), screen + ' ' + exit);
    }
  }
});

test('the bell lift opens when the Bell Warden dies, shows one honest line, and goes nowhere yet', () => {
  const game = begin();
  enter(game, 'G11');
  assert.equal(WORLD.G11.exits.up.label, 'Lift locked');
  assert.equal(game.room.sealed, true);
  assert.equal(exitAvailable(WORLD, WORLD.G11, 'up', new Set(), new Set(['root-leap', 'blink', 'tide-dive', 'grapple'])), false);
  clear(game);
  assert.equal(game.exitStatus('up'), 'The lift hums but the chain is cut above');
  assert.ok(game.openedGates.has('bell-lift'));
  assert.equal(game.exitStatus('up'), 'The lift hums but the chain is cut above');
  assert.ok(!/stormspire/i.test(game.exitStatus('up')));
  Object.assign(game.player, doorway(WORLD.G11, 'up'));
  assert.equal(game.nearbyInteraction().locked, true);
  assert.equal(game.interact(), false);
  assert.equal(game.crossExit('up'), false);
  assert.equal(game.room.screen.id, 'G11');
  const restored = reload(game);
  assert.ok(restored.openedGates.has('bell-lift'));
});

test('the Cinder Chute lever opens a persistent shortcut back to the Bell Warden’s Court', () => {
  const game = begin();
  enter(game, 'G11');
  clear(game);
  assert.equal(game.exitStatus('down'), 'Lift locked');
  enter(game, 'K8');
  clear(game);
  Object.assign(game.player, WORLD.K8.exits.up.lever);
  assert.equal(game.nearbyInteraction().kind, 'gate');
  assert.ok(game.interact());
  assert.ok(game.openedGates.has('cinder-chute'));
  assert.equal(game.exitStatus('up'), '');
  enter(game, 'G11');
  assert.equal(game.exitStatus('down'), '');
});

test('the Root Leap gap between the Fog Market and the Quiet Mausoleum needs the leap, both ways', () => {
  for (const [from, to, dir] of [['G10', 'G12', 'east'], ['G12', 'G10', 'west']]) {
    const game = begin();
    enter(game, from);
    clear(game);
    const exit = WORLD[from].exits[dir];
    Object.assign(game.player, exit.leapPoint);
    assert.equal(game.exitStatus(dir), 'Root Leap');
    assert.equal(game.nearbyInteraction().locked, true);
    game.movementAbilities.add('blink');
    assert.equal(game.nearbyInteraction().locked, true, 'Blink does not cross');
    game.movementAbilities.add('root-leap');
    assert.equal(game.exitStatus(dir), '');
    assert.ok(game.interact());
    frames(game, 80);
    assert.equal(game.room.screen.id, to);
    assert.ok(game.isWalkable(game.player, game.player.radius));
  }
});

test('treasure rooms pay once and hand out moonwax', () => {
  const game = begin();
  game.movementAbilities.add('root-leap');
  enter(game, 'G12');
  const { treasure } = WORLD.G12;
  Object.assign(game.player, treasure);
  assert.ok(game.interact());
  assert.equal(game.echoes, 260);
  assert.ok(game.drops.some(drop => drop.kind === 'item' && drop.id === 'moonwax'));
  for (const id of ['G9', 'K6']) {
    const room = WORLD[id].treasure;
    assert.ok(room.rich && room.echoes > 200, id);
  }
  game.setMode('playing');
  Object.assign(game.player, game.drops.find(drop => drop.id === 'moonwax'));
  frames(game, 2);
  assert.equal(data(game).ilse.wax, 1);
});

test('a save from before Gallowmere still loads, and Ilse, the ember and Oss round-trip', () => {
  const game = begin();
  enter(game, 'M8');
  assert.ok(game.rest());
  game.echoes = 41;
  data(game).ilse = { state: 'kept', wax: 2, fed: 3, reward: 'candle' };
  data(game).ember = 'kept';
  game.openedGates.add('ferry-to-gallowmere');
  const back = reload(game);
  assert.deepEqual(data(back).ilse, { state: 'kept', wax: 2, fed: 3, reward: 'candle' });
  assert.equal(data(back).ember, 'kept');
  assert.ok(back.openedGates.has('ferry-to-gallowmere'));
  const old = JSON.parse(JSON.stringify(game.snapshot()));
  for (const key of ['ilse', 'ember', 'smith', 'oss']) delete old.campaign[key];
  old.openedGates = old.openedGates.filter(id => id !== 'ferry-to-gallowmere');
  const restored = new Game();
  assert.ok(restored.load(old));
  assert.equal(restored.echoes, 41);
  assert.deepEqual(data(restored).ilse, { state: 'asking', wax: 0, fed: 0, reward: '' });
  assert.equal(data(restored).ember, 'none');
  assert.equal(data(restored).smith, 'alive');
  const current = game.snapshot();
  for (const bad of [{ ilse: { state: 'vanished', wax: 0, fed: 0, reward: '' } }, { ember: 'lost' }, { smith: 'dead' },
    { ilse: { state: 'asking', wax: 0, fed: 9, reward: '' } }]) {
    assert.equal(decodeJourney({ ...current, campaign: { ...current.campaign, ...bad } }, WORLD, game.catalog), null);
  }
});

function giveWax(game, count = 1) {
  data(game).ilse.wax += count;
}

function meetIlse(game) {
  enter(game, 'G3');
  examine(game, 'ilse');
}

test('Ilse asks three times, warns before the point of no return, and keeping the candle buffs Gallowmere', () => {
  let game = begin();
  meetIlse(game);
  assert.ok(game.journal.has('ilse-first'));
  assert.match(game.dialogue.node.text, /moonwax/);
  assert.ok(!game.dialogue.node.replies.some(reply => reply.text.startsWith('Give')), 'no wax, no feeding');
  game.togglePause();
  giveWax(game, 3);
  meetIlse(game);
  assert.ok(!game.dialogue.node.replies.some(reply => reply.text.startsWith('Let the candle')), 'no letting go at the first ask');
  answer(game, 'Give her moonwax');
  const first = game.dialogue.node.text;
  game.togglePause();
  meetIlse(game);
  answer(game, 'Give her moonwax');
  assert.notEqual(game.dialogue.node.text, first, 'each ask is a little more wrong');
  assert.equal(data(game).ilse.fed, 2);
  assert.ok(game.journal.has('ilse-warning'), 'the warning is recorded');
  assert.match(game.dialogue.node.text, /Warning/);
  assert.equal(data(game).ilse.state, 'asking', 'nothing is bound yet');
  answer(game, 'Give her the last moonwax');
  assert.match(game.dialogue.node.text, /not go out again/);
  assert.equal(data(game).ilse.state, 'asking', 'still nothing lost on the confirmation');
  game = reload(game);
  meetIlse(game);
  answer(game, 'Give her the last moonwax');
  answer(game, 'Feed the candle for good');
  assert.equal(data(game).ilse.state, 'kept');
  assert.ok(data(game).endings.ilseFed && data(game).endings.ilseKept && game.journal.has('ilse-kept'));
  assert.equal(data(game).ilse.wax, 0);
  assert.match(game.dialogue.node.text, /candle can spare/);
  answer(game, 'The blessed flask');
  assert.equal(data(game).ilse.reward, 'flask');
  assert.ok(data(game).endings.ilseFlask);
  // The flask heals more.
  const plain = begin();
  for (const g of [game, plain]) {
    g.setMode('playing');
    g.player.hp = 1;
    g.drink();
    frames(g, 60);
  }
  assert.ok(game.player.hp - 1 > (plain.player.hp - 1) * 1.2);
  // Gallowmere is a little harder; Cellars and Lagoon are not.
  const base = begin();
  for (const g of [game, base]) enter(g, 'G4');
  const buffed = game.room.enemies[0], normal = base.room.enemies[0];
  assert.ok(buffed.maxHp > normal.maxHp && buffed.damage > normal.damage);
  enter(game, 'K2');
  enter(base, 'K2');
  assert.equal(game.room.enemies[0].maxHp, base.room.enemies[0].maxHp);
  const restored = reload(game);
  assert.equal(data(restored).ilse.reward, 'flask');
  enter(restored, 'G4');
  assert.equal(restored.room.enemies[0].maxHp, buffed.maxHp);
});

test('keeping the candle can pay in her candle weapon', () => {
  const game = begin();
  Object.assign(data(game).ilse, { state: 'kept', fed: 3 });
  meetIlse(game);
  answer(game, 'Her candle');
  assert.equal(data(game).ilse.reward, 'candle');
  assert.ok(game.drops.some(drop => drop.kind === 'weapon' && drop.id === 'last-candle' && drop.permanent));
  assert.ok(data(game).endings.ilseCandle);
  examine(game, 'ilse');
  assert.ok(!game.dialogue.node.replies.some(reply => reply.text.startsWith('Her candle')));
});

test('letting the candle go out turns Ilse into a fightable elite and Gallowmere gets no buff', () => {
  let game = begin();
  Object.assign(data(game).ilse, { fed: 1, wax: 1 });
  meetIlse(game);
  answer(game, 'Let the candle go out');
  assert.match(game.dialogue.node.text, /so do I/);
  assert.equal(data(game).ilse.state, 'asking', 'confirmation first');
  answer(game, 'Let it go out');
  assert.equal(data(game).ilse.state, 'fight');
  assert.ok(data(game).endings.ilseLetGo && !data(game).endings.ilseFed);
  const ilse = game.room.enemies.find(enemy => enemy.definition.id === 'ilse');
  assert.ok(ilse && ilse.affixes.length === 1 && ilse.maxHp > 300);
  // Leaving breaks off the fight, and she is still waiting when you return.
  enter(game, 'G2');
  assert.equal(data(game).ilse.state, 'out');
  game = reload(game);
  enter(game, 'G3');
  const again = game.room.enemies.find(enemy => enemy.definition.id === 'ilse');
  assert.ok(again, 'the fight resumes on return');
  clear(game);
  assert.equal(data(game).ilse.state, 'dead');
  assert.ok(data(game).endings.ilseSlain && game.journal.has('ilse-slain'));
  examine(game, 'ilse-remains');
  answer(game, 'Take her candle');
  assert.equal(data(game).ilse.reward, 'candle');
  assert.ok(!game.campaign.points().some(point => point.id === 'ilse-remains'));
  assert.ok(data(reload(game)).endings.ilseSlain);
  enter(game, 'G4');
  const normal = begin();
  enter(normal, 'G4');
  assert.equal(game.room.enemies[0].maxHp, normal.room.enemies[0].maxHp, 'no buff');
});

test('the Bell Warden hesitates when the candle was fed', () => {
  const run = fed => {
    const game = begin();
    if (fed) game.campaign.flag('ilseFed');
    enter(game, 'G11');
    game.room.arrivalUntil = 0;
    game.room.enteredAt = -10;
    const warden = game.room.enemies[0];
    Object.assign(game.player, { x: warden.x - 140, y: warden.y });
    let first = null;
    for (let i = 0; i < 400 && first === null; i++) {
      game.player.hp = game.player.maxHp;
      game.step(STEP);
      if (game.telegraphs.some(tell => tell.source === warden)) first = game.time;
    }
    return first;
  };
  assert.ok(run(true) > run(false) + 1.5);
});

function withEmber(game) {
  data(game).ember = 'carried';
}

function visitFennick(game) {
  enter(game, 'T2');
  examine(game, 'fennick');
}

test('giving Fennick the black ember forges a unique hammer, warns first, and ends the smith', () => {
  let game = begin();
  visitFennick(game);
  assert.ok(!game.dialogue.node.replies.some(reply => reply.text.includes('ember')), 'no ember, the usual service');
  assert.ok(game.dialogue.node.replies.some(reply => reply.text.startsWith('Show me the forge')));
  game.togglePause();
  withEmber(game);
  visitFennick(game);
  answer(game, 'Show him the black ember');
  assert.match(game.dialogue.node.text, /No more kettles/);
  assert.equal(data(game).smith, 'alive', 'nothing happens on the warning');
  game.togglePause();
  game = reload(game);
  visitFennick(game);
  answer(game, 'Show him the black ember');
  answer(game, 'Ask him to forge it anyway');
  assert.equal(data(game).smith, 'gone');
  assert.equal(data(game).ember, 'given');
  assert.ok(data(game).endings.emberGiven && data(game).endings.fennickGone);
  assert.ok(game.drops.some(drop => drop.kind === 'weapon' && drop.id === 'kettle-hammer' && drop.permanent));
  assert.ok(game.journal.has('ember-given'));
  game.setMode('playing');
  Object.assign(game.player, { x: 614, y: 279 });
  assert.notEqual(game.nearbyInteraction()?.kind, 'story', 'Fennick is gone');
  assert.ok(game.campaign.points().some(point => point.id === 'forge-cold'));
  const restored = reload(game);
  assert.equal(data(restored).smith, 'gone');
  assert.ok(!restored.nearbyInteraction() || restored.nearbyInteraction().kind !== 'story');
});

test('refusing to forge the ember keeps it for the ending, and Fennick still works', () => {
  const game = begin();
  withEmber(game);
  visitFennick(game);
  answer(game, 'Show him the black ember');
  answer(game, 'Keep the ember');
  assert.equal(data(game).ember, 'kept');
  assert.equal(data(game).smith, 'alive');
  assert.ok(data(game).endings.emberKept && game.journal.has('ember-kept'));
  visitFennick(game);
  assert.ok(!game.dialogue.node.replies.some(reply => reply.text.includes('ember')));
  assert.ok(game.dialogue.node.replies.some(reply => reply.text.startsWith('Show me the forge')));
  assert.equal(data(reload(game)).ember, 'kept');
});

test('Fennick reacts to the Last Kiln’s shard without promising the Cathedral', () => {
  const game = begin();
  for (const boss of ['root-surveyor', 'drowned-vane', 'unbound-catalog', 'last-kiln']) game.deadBosses.add(boss);
  visitFennick(game);
  assert.ok(game.journal.has('fennick-kiln'));
  assert.ok(!/is open|will open/.test(game.dialogue.node.text));
});

test('each new boss pays its reward: the Warden a relic and the lift, the Kiln a shard, relic, brand and ember', () => {
  const warden = begin();
  enter(warden, 'G11');
  clear(warden);
  assert.ok(warden.deadBosses.has('bell-warden'));
  assert.ok(!warden.moonShards.has('bell-warden'), 'no moon shard');
  assert.equal(warden.echoes, 750);
  assert.ok(warden.drops.some(drop => drop.kind === 'relic' && drop.id === 'warden-bell'));
  assert.ok(warden.journal.has('bell-warden-down'));

  const kiln = begin();
  enter(kiln, 'K7');
  assert.equal(kiln.room.sealed, true);
  clear(kiln);
  assert.ok(kiln.deadBosses.has('last-kiln') && kiln.moonShards.has('last-kiln'));
  assert.equal(kiln.echoes, 1000);
  for (const [kind, id] of [['relic', 'kiln-heart'], ['infusion', 'kiln-brand'], ['item', 'black-ember']]) {
    assert.ok(kiln.drops.some(drop => drop.kind === kind && drop.id === id), id);
  }
  const ember = kiln.drops.find(drop => drop.id === 'black-ember');
  Object.assign(kiln.player, ember);
  frames(kiln, 2);
  assert.equal(data(kiln).ember, 'carried');
  assert.ok(kiln.journal.has('ember-found'));
  // Rest and reload: the shard and the rewards still exist.
  enter(kiln, 'K5');
  assert.ok(kiln.rest());
  const restored = reload(kiln);
  assert.ok(restored.moonShards.has('last-kiln'));
  enter(restored, 'K7');
  assert.equal(restored.room.enemies.length, 0);
  assert.ok(restored.drops.some(drop => drop.id === 'kiln-brand'));
});

test('the Kiln Brand beats every other infusion, is never rolled, and works as a weapon infusion', () => {
  const brand = infusions.find(infusion => infusion.id === 'kiln-brand');
  assert.ok(brand.exclusive);
  const random = randomSource(7);
  for (let i = 0; i < 4000; i++) {
    for (const drop of rollEquipment(random, 'boss')) assert.notEqual(drop.id, 'kiln-brand');
  }
  const damage = id => {
    const game = begin();
    enter(game, 'K2');
    game.room.enemies.length = 0;
    game.player.infusion = id;
    const dummy = game.spawnEnemy('gumroot', { x: game.player.x + 60, y: game.player.y, noLoot: true });
    dummy.hp = dummy.maxHp = 5000;
    dummy.armor = dummy.resist = 0;
    for (let i = 0; i < 2 * 120; i++) game.step(STEP, { aim: dummy, attack: i % 40 < 30, x: 0, y: 0 });
    return dummy.maxHp - dummy.hp;
  };
  const best = Math.max(...infusions.filter(infusion => !infusion.exclusive).map(infusion => damage(infusion.id)));
  assert.ok(damage('kiln-brand') > best * 1.02, 'stronger than every other infusion');
  const game = begin();
  for (let cycle = 0; cycle < 8; cycle++) game.cycle = cycle;
  assert.ok(!game.catalog.infusions.list.filter(infusion => !infusion.exclusive).some(infusion => infusion.id === 'kiln-brand'));
});

test('Oss offers the long river to Gallowmere as a reward only while the ferry runs', () => {
  const game = begin();
  const learn = (...ids) => ids.forEach(id => game.player.learned.set(id, 1));
  learn('suture-shot', 'hush-bolt', 'spore-lamp', 'bellbreak', 'gatehouse');
  enter(game, 'L3');
  assert.deepEqual(ferryDestinations(game), ['L7']);
  for (let trip = 1; trip <= 3; trip++) {
    examine(game, 'oss');
    assert.ok(!game.dialogue.node.replies.some(reply => reply.text.startsWith('Take the long river')), 'not yet, trip ' + trip);
    answer(game, 'Cross the water');
    answer(game, 'Give ');
    answer(game, 'Pay and cross');
    enter(game, 'L3');
    game.setMode('playing');
  }
  assert.ok(game.openedGates.has('ferry-to-gallowmere'));
  assert.ok(game.journal.has('oss-river'));
  assert.deepEqual(ferryDestinations(game), ['L7', 'G1']);
  examine(game, 'oss');
  answer(game, 'Take the long river to Gallowmere');
  answer(game, 'Give ');
  answer(game, 'Pay and cross');
  assert.equal(game.room.screen.id, 'G1');
  assert.ok(game.isWalkable(game.player, game.player.radius));
  assert.ok(game.campaign.points().some(point => point.id === 'oss'), 'the boat is at the gate');
  assert.deepEqual(ferryDestinations(game), ['L3']);
  const restored = reload(game);
  assert.ok(restored.openedGates.has('ferry-to-gallowmere'));
  // Once Oss leaves with his passenger the river closes.
  data(game).oss.state = 'gone';
  assert.deepEqual(ferryDestinations(game), []);
  assert.ok(!game.campaign.points().some(point => point.id === 'oss'));
});

test('Pim and Mara each have a line about Gallowmere, and random encounters roll in the new lands', () => {
  const game = begin();
  data(game).mara = { index: 4, answered: true, misses: 0, outcome: 'roped' };
  for (const id of ['pim', 'mara']) {
    const plain = game.campaign.page(id).text;
    game.visited.add('G1');
    assert.notEqual(game.campaign.page(id).text, plain, id);
    game.visited.delete('G1');
  }
  const regions = new Set();
  for (let cycle = 1; cycle <= 12; cycle++) {
    game.cycle = cycle;
    game.campaign.cycle(true);
    for (const incident of data(game).incidents) regions.add(game.world[incident.screen].region);
    const spot = game.world[data(game).bram.spot];
    assert.ok(spot);
  }
  assert.ok(regions.has('gallowmere') && regions.has('bone-cellars'), [...regions].join());
});

test('the five new enemies act: wail pushes and slows, the coffin opens, ash burns, the thrall scorches', () => {
  const run = (id, setup = () => {}, seconds = 12) => {
    const game = begin();
    enter(game, 'K6');
    game.room.terrain = [];
    game.room.enemies = [];
    Object.assign(game.player, { x: 420, y: 270 });
    const enemy = game.spawnEnemy(id, { x: 520, y: 270, noLoot: true });
    assert.ok(enemy, id);
    game.room.enteredAt = -10;
    game.room.arrivalUntil = 0;
    setup(game, enemy);
    const log = { slowed: false, hounds: 0, zones: 0, burned: false, minX: 999, maxX: 0, tells: 0 };
    game.on('telegraph', ({ telegraph }) => { if (telegraph.source === enemy) log.tells++; });
    for (let i = 0; i < seconds * 120; i++) {
      game.player.hp = game.player.maxHp;
      game.step(STEP);
      log.slowed ||= game.player.statuses.has('slow');
      log.burned ||= game.player.statuses.has('burn');
      log.hounds = Math.max(log.hounds, game.room.enemies.filter(other => other.coffinSpawn && other.hp > 0).length);
      log.zones = Math.max(log.zones, game.zones.filter(zone => zone.source === enemy).length);
      log.minX = Math.min(log.minX, game.player.x);
    }
    return { game, enemy, log };
  };
  const weeper = run('weeper');
  assert.ok(weeper.log.tells > 0 && weeper.log.slowed, 'the wail slows');
  assert.ok(weeper.log.minX < 419, 'and pushes outward');
  assert.equal(run('hearse-bearer').log.hounds, 2, 'two small hounds');
  assert.ok(run('hearse-bearer').game.room.enemies.filter(e => e.coffinSpawn).every(hound => hound.maxHp < 60));
  const crawler = run('ash-crawler');
  assert.ok(crawler.log.zones >= 3 && crawler.log.zones <= 7, 'ash trail ' + crawler.log.zones);
  assert.ok(crawler.log.burned, 'the ash burns');
  const thrall = run('kiln-thrall');
  assert.ok(thrall.log.tells > 0 && thrall.log.burned, 'the thrall burns what comes close');
  const far = run('kiln-thrall', game => Object.assign(game.player, { x: 150, y: 270 }));
  assert.ok(far.log.tells > 0, 'and throws from afar');
});

test('kiln vents telegraph first, then blast and set you alight', () => {
  const game = begin();
  enter(game, 'K3');
  const vent = game.room.terrain.find(feature => feature.prop === 'vent');
  assert.ok(vent && vent.kind === 'hazard');
  game.room.enemies.length = 0;
  game.room.cleared = false;
  game.room.sealed = false;
  game.room.enteredAt = -100;
  Object.assign(game.player, { x: vent.x, y: vent.y });
  vent.next = 0;
  const start = game.player.hp;
  let warned = false;
  game.on('telegraph', ({ telegraph }) => { warned ||= telegraph.color === '#ff8a3c'; });
  frames(game, 20);
  assert.ok(warned, 'a warning shows first');
  assert.equal(game.player.hp, start, 'nothing lands during the warning');
  frames(game, 120);
  assert.ok(game.player.hp < start, 'the vent blasts');
  assert.ok(game.player.statuses.has('burn'));
});

test('danger three and four hit harder and never draft two elites on a screen', () => {
  const game = begin();
  for (const node of NEW.filter(node => node.type !== 'boss' && node.encounter.length)) {
    for (let cycle = 0; cycle < 30; cycle++) {
      assert.ok(screenEncounter(node, 9, cycle, game.catalog).filter(enemy => enemy.affixes?.length).length <= 1);
    }
  }
  const same = id => {
    const g = begin();
    enter(g, id);
    return g.createEnemy(g.catalog.enemies.get('grave-hound'), { x: 300, y: 270 }, false);
  };
  const [gallowmere, cellars, lagoon] = [same('G4'), same('K2'), same('L2')];
  assert.ok(cellars.damage > gallowmere.damage && gallowmere.damage > lagoon.damage);
  assert.ok(cellars.maxHp > gallowmere.maxHp && gallowmere.maxHp > lagoon.maxHp);
});

test('the dev sandbox starts both boss fights and spawns every new enemy', () => {
  const game = new Sandbox({ catalog: devCatalog(workshop) });
  game.start('priest');
  game.options.god = true;
  for (const arena of ['bell-court', 'last-kiln-hall']) assert.ok(game.world[arena], arena);
  for (const arena of ['hearse-yard', 'fog-market', 'ash-drifts', 'skull-gallery']) assert.ok(game.world[arena], arena);
  for (const [arena, boss] of [['bell-court', 'bell-warden'], ['last-kiln-hall', 'last-kiln']]) {
    game.setArena(arena);
    assert.equal(game.spawn(boss).length, 1, boss);
    for (let i = 0; i < 600; i++) game.step(STEP);
    assert.equal(game.mode, 'playing');
    assert.ok(game.room.enemies.some(enemy => enemy.definition.id === boss && enemy.hp > 0));
  }
  for (const id of ['weeper', 'hearse-bearer', 'ash-crawler', 'kiln-thrall']) {
    game.setArena('ash-drifts');
    assert.equal(game.spawn(id).length, 1, id);
  }
});

const ROUTES = {
  'bell-warden': ['W9', 'east', 'south', 'east', 'south', 'south'],
  'last-kiln': ['G8', 'down', 'east', 'east', 'south', 'south']
};
const TARGET = { 'bell-warden': 'G11', 'last-kiln': 'K7' };

function walk(game, dir) {
  if (dir === 'up' || dir === 'down') {
    Object.assign(game.player, doorway(game.room.screen, dir));
    assert.equal(game.crossExit(dir), true, dir);
    return;
  }
  Object.assign(game.player, doorway(game.room.screen, dir, game.player.radius), { dash: null });
  const [x, y] = DIRECTION[dir];
  game.step(STEP, { x, y });
}

test('every class can walk to both new bosses with no movement and fight them headlessly', () => {
  for (const classId of CLASSES) for (const [boss, [start, ...route]] of Object.entries(ROUTES)) {
    const game = begin(classId);
    enter(game, start);
    for (const dir of route) {
      frames(game, 150, { attack: true, casts: [0, 1] });
      game.player.hp = game.player.maxHp;
      clear(game);
      game.setMode('playing');
      walk(game, dir);
    }
    assert.equal(game.room.screen.id, TARGET[boss], classId + ' ' + boss);
    assert.equal(game.movementAbilities.size, 0, 'no movement was needed');
    const enemy = game.room.enemies.find(entry => entry.definition.id === boss);
    for (let frame = 0; frame < 120 * 40 && enemy.hp > 0; frame++) {
      game.player.hp = game.player.maxHp;
      if (game.mode !== 'playing') game.setMode('playing');
      if (frame % 1200 === 600) game.damage(game.player, enemy, enemy.maxHp * .22, 'PURE');
      const x = enemy.x - game.player.x, y = enemy.y - game.player.y;
      const near = Math.hypot(x, y) > 80 ? 1 : 0;
      game.step(STEP, { x: x * near, y: y * near, aim: enemy, attack: frame % 90 < 70,
        casts: frame % 240 === 0 ? [0, 1] : [], dash: frame % 500 === 0 });
    }
    clear(game);
    assert.ok(game.deadBosses.has(boss), classId + ' ' + boss);
  }
});
